import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import { isUuid } from "@/lib/order-admin";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { id } = await params;
  if (!isUuid(id)) return apiError(400, "VALIDATION_ERROR", "Invalid order ID.");

  const { data: order, error: orderError } = await auth.supabase
    .from("orders")
    .select("id")
    .eq("id", id)
    .maybeSingle();
  if (orderError) {
    console.error("Could not verify order for timeline lookup.", orderError);
    return apiError(500, "TIMELINE_LOAD_FAILED", "Could not load order timeline.");
  }
  if (!order) return apiError(404, "NOT_FOUND", "Order not found.");

  const [activityResult, historyResult] = await Promise.all([
    auth.supabase.from("order_activity").select("*").eq("order_id", id).order("created_at", { ascending: false }),
    auth.supabase.from("order_status_history").select("*").eq("order_id", id).order("created_at", { ascending: false }),
  ]);
  if (activityResult.error || historyResult.error) {
    console.error("Could not load order timeline.", {
      activity: activityResult.error,
      statusHistory: historyResult.error,
    });
    return apiError(500, "TIMELINE_LOAD_FAILED", "Could not load order timeline.");
  }

  const events = [
    ...(activityResult.data ?? []).map((item) => ({ ...item, source: "activity" })),
    ...(historyResult.data ?? []).map((item) => ({
      id: item.id,
      order_id: item.order_id,
      event_type: "order_status_changed",
      description: `Order status changed from ${item.previous_status ?? "—"} to ${item.new_status}.`,
      details: { previous_status: item.previous_status, new_status: item.new_status, remarks: item.remarks },
      actor_id: item.changed_by,
      actor_type: item.changed_by_type,
      created_at: item.created_at,
      source: "status_history",
    })),
  ].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));

  return apiSuccess(events);
}
