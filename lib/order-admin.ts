import {
  apiError,
  apiSuccess,
  requireAdminApi,
} from "@/lib/admin-api";

export const orderStatuses = [
  "pending_payment",
  "confirmed",
  "processing",
  "dispatched",
  "out_for_delivery",
  "delivered",
  "cancelled",
  "return_requested",
  "returned",
] as const;

export const paymentStatuses = [
  "pending",
  "paid",
  "failed",
  "partially_refunded",
  "refunded",
] as const;

export const fulfilmentStatuses = [
  "not_sent",
  "message_prepared",
  "sent",
  "accepted",
  "rejected",
  "processing",
  "dispatched",
  "delivered",
] as const;

export function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export async function writeOrderActivity(
  supabase: Awaited<ReturnType<typeof requireAdminApi>> extends infer T
    ? Exclude<T, { response: unknown }> extends { supabase: infer S }
      ? S
      : never
    : never,
  input: {
    order_id: string;
    event_type: string;
    description: string;
    actor_id: string;
    details?: Record<string, unknown>;
  },
) {
  const { error } = await supabase.from("order_activity").insert({
    order_id: input.order_id,
    event_type: input.event_type,
    description: input.description,
    actor_id: input.actor_id,
    actor_type: "admin",
    details: input.details ?? {},
  });
  if (error) {
    console.error("Could not record order activity.", error);
    return false;
  }
  return true;
}

export function notFound() {
  return apiError(404, "NOT_FOUND", "Order not found.");
}

export function serverError(message = "Could not complete the order request.") {
  return apiError(500, "ORDER_REQUEST_FAILED", message);
}

export { apiError, apiSuccess };
