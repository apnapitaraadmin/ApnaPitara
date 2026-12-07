import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import { isUuid, writeOrderActivity } from "@/lib/order-admin";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteContext) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { id } = await params;
  if (!isUuid(id)) return apiError(400, "VALIDATION_ERROR", "Invalid order ID.");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "A JSON request body is required.");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return apiError(400, "VALIDATION_ERROR", "Payment details are required.");
  }
  const values = body as Record<string, unknown>;
  const reference = values.transaction_reference;
  const remarks = values.remarks;
  if (
    (reference !== undefined && (typeof reference !== "string" || reference.trim().length > 200)) ||
    (remarks !== undefined && (typeof remarks !== "string" || remarks.length > 500))
  ) {
    return apiError(400, "VALIDATION_ERROR", "Check the transaction reference and remarks.");
  }

  const { data: order, error: orderError } = await auth.supabase
    .from("orders")
    .select("id,order_number,total_amount,payment_status")
    .eq("id", id)
    .maybeSingle();
  if (orderError) {
    console.error("Could not load order for payment verification.", orderError);
    return apiError(500, "PAYMENT_VERIFY_FAILED", "Could not verify payment.");
  }
  if (!order) return apiError(404, "NOT_FOUND", "Order not found.");
  if (order.payment_status === "paid") {
    return apiError(409, "PAYMENT_ALREADY_CONFIRMED", "Payment has already been confirmed for this order.");
  }

  const amount = Number(order.total_amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return apiError(409, "INVALID_PAYMENT_AMOUNT", "The order total must be greater than zero before payment can be verified.");
  }
  const now = new Date().toISOString();
  const paymentData = {
    payment_method: "manual_upi",
    payment_status: "paid",
    amount,
    transaction_reference: typeof reference === "string" ? reference.trim() || null : null,
    paid_at: now,
    verified_by: auth.user.id,
    verified_at: now,
    remarks: typeof remarks === "string" ? remarks.trim() || null : null,
  };

  const { data: priorPayment, error: priorPaymentError } = await auth.supabase
    .from("order_payments")
    .select("id,payment_status")
    .eq("order_id", id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (priorPaymentError) {
    console.error("Could not load existing order payment.", priorPaymentError);
    return apiError(500, "PAYMENT_VERIFY_FAILED", "Could not verify payment.");
  }

  const { data: claimedOrder, error: claimError } = await auth.supabase
    .from("orders")
    .update({ payment_status: "paid", updated_at: now })
    .eq("id", id)
    .eq("payment_status", order.payment_status)
    .select("id")
    .maybeSingle();
  if (claimError) {
    console.error("Could not mark order payment as verified.", claimError);
    return apiError(500, "PAYMENT_STATUS_UPDATE_FAILED", "Could not update order payment status.");
  }
  if (!claimedOrder) {
    return apiError(409, "PAYMENT_ALREADY_CONFIRMED", "The order payment was updated by another administrator. Reload the order.");
  }

  const paymentResult = priorPayment
    ? await auth.supabase.from("order_payments").update(paymentData).eq("id", priorPayment.id).select("*").single()
    : await auth.supabase.from("order_payments").insert({ order_id: id, ...paymentData }).select("*").single();
  if (paymentResult.error) {
    console.error("Could not record verified order payment.", paymentResult.error);
    const { error: rollbackError } = await auth.supabase
      .from("orders")
      .update({ payment_status: order.payment_status, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("payment_status", "paid");
    if (rollbackError) {
      console.error("Could not restore payment status after payment recording failed.", rollbackError);
    }
    const status = paymentResult.error.code === "23505" ? 409 : 500;
    return apiError(status, status === 409 ? "PAYMENT_REFERENCE_USED" : "PAYMENT_VERIFY_FAILED",
      status === 409 ? "This transaction reference is already recorded." : "Could not record payment verification.");
  }

  const recorded = await writeOrderActivity(auth.supabase, {
    order_id: id,
    event_type: "payment_verified",
    description: "Manual UPI payment verified by an administrator.",
    actor_id: auth.user.id,
    details: {
      amount,
      transaction_reference: paymentData.transaction_reference,
      payment_id: paymentResult.data.id,
    },
  });
  if (!recorded) {
    return apiError(500, "ORDER_AUDIT_FAILED", "Payment was recorded, but its activity could not be recorded. Contact support.");
  }

  return apiSuccess(paymentResult.data, "Payment verified and recorded.");
}
