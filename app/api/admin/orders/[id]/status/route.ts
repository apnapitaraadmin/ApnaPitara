import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import {
  isUuid,
  orderStatuses,
} from "@/lib/order-admin";

type RouteContext = { params: Promise<{ id: string }> };
type OrderStatus = typeof orderStatuses[number];

const transitions: Record<OrderStatus, readonly OrderStatus[]> = {
  pending_payment: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["dispatched", "cancelled"],
  dispatched: ["out_for_delivery", "delivered"],
  out_for_delivery: ["delivered"],
  delivered: ["return_requested"],
  cancelled: [],
  return_requested: ["returned"],
  returned: [],
};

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
    return apiError(400, "VALIDATION_ERROR", "A valid order status is required.");
  }
  const nextStatus = (body as Record<string, unknown>).status;
  const remarks = (body as Record<string, unknown>).remarks;
  if (
    typeof nextStatus !== "string" ||
    !orderStatuses.includes(nextStatus as OrderStatus) ||
    (remarks !== undefined && (typeof remarks !== "string" || remarks.length > 500))
  ) {
    return apiError(400, "VALIDATION_ERROR", "Choose a valid order status and remarks up to 500 characters.");
  }

  const { data: order, error: loadError } = await auth.supabase
    .from("orders")
    .select("id,order_number,order_status,payment_status")
    .eq("id", id)
    .maybeSingle();
  if (loadError) {
    console.error("Could not load order for status update.", loadError);
    return apiError(500, "ORDER_STATUS_FAILED", "Could not update order status.");
  }
  if (!order) return apiError(404, "NOT_FOUND", "Order not found.");
  if (order.order_status === nextStatus) {
    return apiError(409, "STATUS_UNCHANGED", "The order already has this status.");
  }
  if (!transitions[order.order_status as OrderStatus]?.includes(nextStatus as OrderStatus)) {
    return apiError(409, "INVALID_STATUS_TRANSITION", "This order status transition is not allowed.");
  }
  if (nextStatus === "confirmed" && order.payment_status !== "paid") {
    return apiError(409, "PAYMENT_NOT_VERIFIED", "Verify payment before confirming the order.");
  }

  if (nextStatus === "dispatched" || nextStatus === "out_for_delivery") {
    const { data: fulfilments, error } = await auth.supabase
      .from("seller_fulfilments")
      .select("id,fulfilment_status")
      .eq("order_id", id);
    if (error) {
      console.error("Could not verify fulfilments before dispatch.", error);
      return apiError(500, "FULFILMENT_LOOKUP_FAILED", "Could not verify order fulfilment.");
    }
    if (!fulfilments?.length || fulfilments.some((item) =>
      !["dispatched", "delivered"].includes(item.fulfilment_status),
    )) {
      return apiError(409, "FULFILMENT_INCOMPLETE", "Update every seller fulfilment to dispatched before updating the order.");
    }
  }

  if (nextStatus === "delivered") {
    const { data: fulfilments, error } = await auth.supabase
      .from("seller_fulfilments")
      .select("id,fulfilment_status")
      .eq("order_id", id);
    if (error) {
      console.error("Could not verify fulfilments before delivery.", error);
      return apiError(500, "FULFILMENT_LOOKUP_FAILED", "Could not verify order fulfilment.");
    }
    if (!fulfilments?.length || fulfilments.some((item) => item.fulfilment_status !== "delivered")) {
      return apiError(409, "FULFILMENT_INCOMPLETE", "Mark every seller fulfilment as delivered before completing this order.");
    }
  }

  const previousStatus = order.order_status;
  const { data: updatedOrder, error: updateError } = await auth.supabase
    .from("orders")
    .update({ order_status: nextStatus, updated_at: new Date().toISOString() })
    .eq("id", id)
    .eq("order_status", previousStatus)
    .select("id,order_number,order_status,updated_at")
    .maybeSingle();
  if (updateError) {
    console.error("Could not update order status.", updateError);
    return apiError(500, "ORDER_STATUS_FAILED", "Could not update order status.");
  }
  if (!updatedOrder) {
    return apiError(409, "ORDER_CHANGED", "The order changed while you were updating it. Reload and try again.");
  }

  const { error: historyError } = await auth.supabase.from("order_status_history").insert({
    order_id: id,
    previous_status: previousStatus,
    new_status: nextStatus,
    remarks: typeof remarks === "string" ? remarks.trim() || null : null,
    changed_by: auth.user.id,
    changed_by_type: "admin",
  });
  if (historyError) {
    console.error("Order status changed but its history could not be recorded.", historyError);
    const { error: rollbackError } = await auth.supabase
      .from("orders")
      .update({ order_status: previousStatus, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("order_status", nextStatus);
    if (rollbackError) {
      console.error("Could not restore order status after history recording failed.", rollbackError);
    }
    return apiError(500, "ORDER_AUDIT_FAILED", "Could not record status history. Reload and verify the current order status before retrying.");
  }

  return apiSuccess(updatedOrder, "Order status updated.");
}
