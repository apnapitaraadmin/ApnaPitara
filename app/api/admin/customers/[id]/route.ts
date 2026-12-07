import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import { isUuid } from "@/lib/customer-admin";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { id } = await params;
  if (!isUuid(id)) return apiError(400, "VALIDATION_ERROR", "Invalid customer ID.");

  const [profileResult, addressesResult, statsResult, ordersResult, profileActivityResult] = await Promise.all([
    auth.supabase.from("customers")
      .select("id,customer_code,full_name,mobile_number,email,status,created_at,updated_at")
      .eq("id", id).maybeSingle(),
    auth.supabase.from("customer_addresses").select("*").eq("customer_id", id).order("is_default", { ascending: false }).order("created_at"),
    auth.supabase.from("admin_customer_order_stats").select("*").eq("id", id).maybeSingle(),
    auth.supabase.from("orders")
      .select("id,order_number,created_at,total_amount,payment_status,order_status")
      .eq("customer_id", id).order("created_at", { ascending: false }).limit(50),
    auth.supabase.from("customer_activity").select("*").eq("customer_id", id).order("created_at", { ascending: false }).limit(100),
  ]);
  if (profileResult.error || addressesResult.error || statsResult.error ||
      ordersResult.error || profileActivityResult.error) {
    console.error("Could not load customer details.", {
      profile: profileResult.error,
      addresses: addressesResult.error,
      statistics: statsResult.error,
      orders: ordersResult.error,
      activity: profileActivityResult.error,
    });
    return apiError(500, "CUSTOMER_LOAD_FAILED", "Could not load customer details.");
  }
  if (!profileResult.data) return apiError(404, "NOT_FOUND", "Customer not found.");

  const orders = ordersResult.data ?? [];
  const orderIds = orders.map((order) => order.id);
  const [orderActivityResult, itemCountResult] = orderIds.length
    ? await Promise.all([
        auth.supabase.from("order_activity").select("id,order_id,event_type,description,actor_type,created_at").in("order_id", orderIds).order("created_at", { ascending: false }).limit(100),
        auth.supabase.from("order_items").select("order_id,quantity").in("order_id", orderIds),
      ])
    : [
        { data: [], error: null },
        { data: [], error: null },
      ];
  if (orderActivityResult.error || itemCountResult.error) {
    console.error("Could not load customer order activity.", {
      orderActivity: orderActivityResult.error,
      orderItems: itemCountResult.error,
    });
    return apiError(500, "CUSTOMER_ACTIVITY_FAILED", "Could not load customer activity.");
  }
  const itemCounts = new Map<string, number>();
  for (const item of itemCountResult.data ?? []) {
    itemCounts.set(item.order_id, (itemCounts.get(item.order_id) ?? 0) + item.quantity);
  }

  return apiSuccess({
    customer: profileResult.data,
    addresses: addressesResult.data ?? [],
    statistics: statsResult.data,
    orders: orders.map((order) => ({
      ...order,
      total_items: itemCounts.get(order.id) ?? 0,
    })),
    activity: [
      ...(profileActivityResult.data ?? []).map((item) => ({ ...item, source: "customer" })),
      ...(orderActivityResult.data ?? []).map((item) => ({
        ...item,
        customer_id: id,
        details: {},
        actor_id: null,
        source: "order",
      })),
    ].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)),
  });
}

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
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return apiError(400, "VALIDATION_ERROR", "Customer profile details are required.");
  }
  const values = body as Record<string, unknown>;
  if (Object.keys(values).some((key) => !["full_name", "mobile_number", "email"].includes(key))) {
    return apiError(400, "VALIDATION_ERROR", "Only name, mobile number, and email may be edited here.");
  }

  const update: Record<string, string | null> = {};
  if (values.full_name !== undefined) {
    if (typeof values.full_name !== "string" || values.full_name.trim().length < 1 || values.full_name.trim().length > 160) {
      return apiError(400, "VALIDATION_ERROR", "Enter a customer name up to 160 characters.");
    }
    update.full_name = values.full_name.trim();
  }
  if (values.mobile_number !== undefined) {
    if (typeof values.mobile_number !== "string" || !/^\+?[0-9\s()-]{10,20}$/.test(values.mobile_number)) {
      return apiError(400, "VALIDATION_ERROR", "Enter a valid mobile number.");
    }
    const digits = values.mobile_number.replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 15) return apiError(400, "VALIDATION_ERROR", "Enter a valid mobile number.");
    update.mobile_number = digits;
  }
  if (values.email !== undefined) {
    if (values.email !== null && (typeof values.email !== "string" ||
      values.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim()))) {
      return apiError(400, "VALIDATION_ERROR", "Enter a valid email address or leave it blank.");
    }
    update.email = typeof values.email === "string" ? values.email.trim().toLowerCase() || null : null;
  }
  if (!Object.keys(update).length) return apiError(400, "VALIDATION_ERROR", "Provide at least one profile field to update.");

  const { data: updated, error } = await auth.supabase.from("customers")
    .update({ ...update, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id,customer_code,full_name,mobile_number,email,status,created_at,updated_at")
    .maybeSingle();
  if (error) {
    console.error("Could not update customer profile.", error);
    return apiError(error.code === "23505" ? 409 : 500,
      error.code === "23505" ? "CUSTOMER_CONFLICT" : "CUSTOMER_UPDATE_FAILED",
      error.code === "23505" ? "That authentication account is already linked to another customer." : "Could not update customer profile.");
  }
  if (!updated) return apiError(404, "NOT_FOUND", "Customer not found.");

  const { error: activityError } = await auth.supabase.from("customer_activity").insert({
    customer_id: id,
    event_type: "profile_updated",
    description: "Customer profile details were updated by an administrator.",
    details: { updated_fields: Object.keys(update) },
    actor_id: auth.user.id,
    actor_type: "admin",
  });
  if (activityError) {
    console.error("Customer profile updated but audit activity could not be recorded.", activityError);
    return apiError(500, "CUSTOMER_AUDIT_FAILED", "Profile was updated, but its audit record could not be saved.");
  }
  return apiSuccess(updated, "Customer profile updated.");
}
