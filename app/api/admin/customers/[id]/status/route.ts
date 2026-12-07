import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import { isUuid } from "@/lib/customer-admin";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteContext) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { id } = await params;
  if (!isUuid(id)) return apiError(400, "VALIDATION_ERROR", "Invalid customer ID.");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "A JSON request body is required.");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body) ||
      !["active", "inactive"].includes(String((body as Record<string, unknown>).status))) {
    return apiError(400, "VALIDATION_ERROR", "Choose active or inactive customer status.");
  }
  const nextStatus = (body as Record<string, string>).status;
  const { data: current, error: loadError } = await auth.supabase.from("customers")
    .select("id,status,full_name")
    .eq("id", id)
    .maybeSingle();
  if (loadError) {
    console.error("Could not load customer status.", loadError);
    return apiError(500, "CUSTOMER_STATUS_FAILED", "Could not update customer status.");
  }
  if (!current) return apiError(404, "NOT_FOUND", "Customer not found.");
  if (current.status === nextStatus) return apiError(409, "STATUS_UNCHANGED", "Customer already has this status.");

  const { data: updated, error } = await auth.supabase.from("customers")
    .update({ status: nextStatus, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", current.status)
    .select("id,customer_code,full_name,status,updated_at")
    .maybeSingle();
  if (error) {
    console.error("Could not update customer status.", error);
    return apiError(500, "CUSTOMER_STATUS_FAILED", "Could not update customer status.");
  }
  if (!updated) return apiError(409, "CUSTOMER_CHANGED", "Customer status changed concurrently. Reload and try again.");

  const { error: activityError } = await auth.supabase.from("customer_activity").insert({
    customer_id: id,
    event_type: "status_changed",
    description: `Customer account changed from ${current.status} to ${nextStatus}.`,
    details: { previous_status: current.status, new_status: nextStatus },
    actor_id: auth.user.id,
    actor_type: "admin",
  });
  if (activityError) {
    console.error("Customer status changed but its audit activity could not be recorded.", activityError);
    return apiError(500, "CUSTOMER_AUDIT_FAILED", "Status changed, but its audit record could not be saved.");
  }
  return apiSuccess(updated, "Customer status updated.");
}
