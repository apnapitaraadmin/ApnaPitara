import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import { isUuid, parseAddressInput } from "@/lib/customer-admin";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { id } = await params;
  if (!isUuid(id)) return apiError(400, "VALIDATION_ERROR", "Invalid customer ID.");

  const { data: customer, error: customerError } = await auth.supabase
    .from("customers").select("id").eq("id", id).maybeSingle();
  if (customerError) {
    console.error("Could not verify customer for address lookup.", customerError);
    return apiError(500, "CUSTOMER_ADDRESSES_FAILED", "Could not load customer addresses.");
  }
  if (!customer) return apiError(404, "NOT_FOUND", "Customer not found.");

  const { data, error } = await auth.supabase.from("customer_addresses")
    .select("*")
    .eq("customer_id", id)
    .order("is_default", { ascending: false })
    .order("created_at");
  if (error) {
    console.error("Could not load customer addresses.", error);
    return apiError(500, "CUSTOMER_ADDRESSES_FAILED", "Could not load customer addresses.");
  }
  return apiSuccess(data ?? []);
}

export async function POST(request: Request, { params }: RouteContext) {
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
  const address = parseAddressInput(body);
  if (!address) return apiError(400, "VALIDATION_ERROR", "Enter a valid address, mobile number, and six-digit PIN code.");
  const { data: customer, error: customerError } = await auth.supabase
    .from("customers").select("id").eq("id", id).maybeSingle();
  if (customerError) {
    console.error("Could not verify customer for address creation.", customerError);
    return apiError(500, "CUSTOMER_ADDRESS_CREATE_FAILED", "Could not add customer address.");
  }
  if (!customer) return apiError(404, "NOT_FOUND", "Customer not found.");

  const isDefault = address.is_default === true;
  const { data: created, error: createError } = await auth.supabase
    .from("customer_addresses")
    .insert({ ...address, is_default: false, customer_id: id })
    .select("*")
    .single();
  if (createError) {
    console.error("Could not create customer address.", createError);
    return apiError(500, "CUSTOMER_ADDRESS_CREATE_FAILED", "Could not add customer address.");
  }

  let saved = created;
  if (isDefault) {
    const { error: clearError } = await auth.supabase.from("customer_addresses")
      .update({ is_default: false })
      .eq("customer_id", id)
      .neq("id", created.id)
      .eq("is_default", true);
    if (clearError) {
      console.error("Could not clear previous default customer address.", clearError);
      return apiError(500, "CUSTOMER_ADDRESS_DEFAULT_FAILED", "Address was added, but its default status could not be set.");
    }
    const { data, error } = await auth.supabase.from("customer_addresses")
      .update({ is_default: true, updated_at: new Date().toISOString() })
      .eq("customer_id", id)
      .eq("id", created.id)
      .select("*")
      .single();
    if (error) {
      console.error("Could not set the new default customer address.", error);
      return apiError(500, "CUSTOMER_ADDRESS_DEFAULT_FAILED", "Address was added, but its default status could not be set.");
    }
    saved = data;
  }

  const { error: activityError } = await auth.supabase.from("customer_activity").insert({
    customer_id: id,
    event_type: "address_added",
    description: "A customer address was added by an administrator.",
    details: { address_id: saved.id, is_default: saved.is_default },
    actor_id: auth.user.id,
    actor_type: "admin",
  });
  if (activityError) {
    console.error("Address added but its customer activity could not be recorded.", activityError);
    return apiError(500, "CUSTOMER_AUDIT_FAILED", "Address was added, but its audit record could not be saved.");
  }
  return apiSuccess(saved, "Customer address added.", 201);
}
