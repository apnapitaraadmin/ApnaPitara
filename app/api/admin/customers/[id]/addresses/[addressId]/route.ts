import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import { isUuid, parseAddressInput } from "@/lib/customer-admin";

type RouteContext = { params: Promise<{ id: string; addressId: string }> };

export async function PATCH(request: Request, { params }: RouteContext) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { id, addressId } = await params;
  if (!isUuid(id) || !isUuid(addressId)) {
    return apiError(400, "VALIDATION_ERROR", "Invalid customer or address ID.");
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "A JSON request body is required.");
  }
  const address = parseAddressInput(body, true);
  if (!address || !Object.keys(address).length) {
    return apiError(400, "VALIDATION_ERROR", "Enter valid address fields.");
  }
  const { data: existing, error: loadError } = await auth.supabase.from("customer_addresses")
    .select("id,customer_id,is_default")
    .eq("id", addressId)
    .eq("customer_id", id)
    .maybeSingle();
  if (loadError) {
    console.error("Could not load customer address for update.", loadError);
    return apiError(500, "CUSTOMER_ADDRESS_UPDATE_FAILED", "Could not update customer address.");
  }
  if (!existing) return apiError(404, "NOT_FOUND", "Customer address not found.");

  if (address.is_default === true) {
    const { error } = await auth.supabase.from("customer_addresses")
      .update({ is_default: false })
      .eq("customer_id", id)
      .neq("id", addressId)
      .eq("is_default", true);
    if (error) {
      console.error("Could not clear previous default address.", error);
      return apiError(500, "CUSTOMER_ADDRESS_DEFAULT_FAILED", "Could not change the default address.");
    }
  }
  const { data, error } = await auth.supabase.from("customer_addresses")
    .update({ ...address, updated_at: new Date().toISOString() })
    .eq("id", addressId)
    .eq("customer_id", id)
    .select("*")
    .maybeSingle();
  if (error) {
    console.error("Could not update customer address.", error);
    return apiError(500, "CUSTOMER_ADDRESS_UPDATE_FAILED", "Could not update customer address.");
  }
  if (!data) return apiError(404, "NOT_FOUND", "Customer address not found.");

  const { error: activityError } = await auth.supabase.from("customer_activity").insert({
    customer_id: id,
    event_type: "address_updated",
    description: "A customer address was updated by an administrator.",
    details: { address_id: addressId, is_default: data.is_default },
    actor_id: auth.user.id,
    actor_type: "admin",
  });
  if (activityError) {
    console.error("Address updated but its activity could not be recorded.", activityError);
    return apiError(500, "CUSTOMER_AUDIT_FAILED", "Address was updated, but its audit record could not be saved.");
  }
  return apiSuccess(data, "Customer address updated.");
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { id, addressId } = await params;
  if (!isUuid(id) || !isUuid(addressId)) {
    return apiError(400, "VALIDATION_ERROR", "Invalid customer or address ID.");
  }
  const { data: existing, error: loadError } = await auth.supabase.from("customer_addresses")
    .select("id")
    .eq("id", addressId)
    .eq("customer_id", id)
    .maybeSingle();
  if (loadError) {
    console.error("Could not load customer address for deletion.", loadError);
    return apiError(500, "CUSTOMER_ADDRESS_DELETE_FAILED", "Could not remove customer address.");
  }
  if (!existing) return apiError(404, "NOT_FOUND", "Customer address not found.");

  const { error } = await auth.supabase.from("customer_addresses")
    .delete()
    .eq("id", addressId)
    .eq("customer_id", id);
  if (error) {
    console.error("Could not remove customer address.", error);
    return apiError(500, "CUSTOMER_ADDRESS_DELETE_FAILED", "Could not remove customer address.");
  }
  const { error: activityError } = await auth.supabase.from("customer_activity").insert({
    customer_id: id,
    event_type: "address_deleted",
    description: "A customer address was removed by an administrator.",
    details: { address_id: addressId },
    actor_id: auth.user.id,
    actor_type: "admin",
  });
  if (activityError) {
    console.error("Address removed but its activity could not be recorded.", activityError);
    return apiError(500, "CUSTOMER_AUDIT_FAILED", "Address was removed, but its audit record could not be saved.");
  }
  return apiSuccess({ id: addressId }, "Customer address removed.");
}
