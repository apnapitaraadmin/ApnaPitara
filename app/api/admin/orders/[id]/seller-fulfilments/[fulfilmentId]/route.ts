import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import { fulfilmentStatuses, isUuid, writeOrderActivity } from "@/lib/order-admin";

type RouteContext = { params: Promise<{ id: string; fulfilmentId: string }> };

const fulfilmentTransitions: Record<string, readonly string[]> = {
  not_sent: ["message_prepared"],
  message_prepared: ["sent", "rejected"],
  sent: ["accepted", "rejected"],
  accepted: ["processing", "rejected"],
  rejected: ["message_prepared"],
  processing: ["dispatched", "rejected"],
  dispatched: ["delivered"],
  delivered: [],
};

export async function PATCH(request: Request, { params }: RouteContext) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { id, fulfilmentId } = await params;
  if (!isUuid(id) || !isUuid(fulfilmentId)) {
    return apiError(400, "VALIDATION_ERROR", "Invalid order or fulfilment ID.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "A JSON request body is required.");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return apiError(400, "VALIDATION_ERROR", "Fulfilment details are required.");
  }
  const values = body as Record<string, unknown>;
  const allowedFields = [
    "fulfilment_status",
    "whatsapp_message_status",
    "courier_name",
    "tracking_number",
    "expected_delivery_at",
    "remarks",
  ];
  if (Object.keys(values).some((key) => !allowedFields.includes(key))) {
    return apiError(400, "VALIDATION_ERROR", "The request contains unsupported fulfilment fields.");
  }
  if (
    (values.fulfilment_status !== undefined &&
      (typeof values.fulfilment_status !== "string" ||
       !fulfilmentStatuses.includes(values.fulfilment_status as typeof fulfilmentStatuses[number]))) ||
    (values.whatsapp_message_status !== undefined &&
      !["not_prepared", "prepared", "sent"].includes(String(values.whatsapp_message_status))) ||
    (values.courier_name !== undefined && (typeof values.courier_name !== "string" || values.courier_name.length > 120)) ||
    (values.tracking_number !== undefined && (typeof values.tracking_number !== "string" || values.tracking_number.length > 120)) ||
    (values.remarks !== undefined && (typeof values.remarks !== "string" || values.remarks.length > 1000)) ||
    (values.expected_delivery_at !== undefined &&
      values.expected_delivery_at !== null &&
      (typeof values.expected_delivery_at !== "string" ||
       Number.isNaN(Date.parse(values.expected_delivery_at))))
  ) {
    return apiError(400, "VALIDATION_ERROR", "Check fulfilment status, shipping details, and remarks.");
  }

  const { data: current, error: loadError } = await auth.supabase
    .from("seller_fulfilments")
    .select("id,order_id,seller_id,fulfilment_status,whatsapp_message_status,courier_name,tracking_number")
    .eq("id", fulfilmentId)
    .eq("order_id", id)
    .maybeSingle();
  if (loadError) {
    console.error("Could not load seller fulfilment.", loadError);
    return apiError(500, "SELLER_FULFILMENT_FAILED", "Could not update seller fulfilment.");
  }
  if (!current) return apiError(404, "NOT_FOUND", "Seller fulfilment not found.");

  const nextStatus = values.fulfilment_status as string | undefined;
  if (
    nextStatus !== undefined &&
    nextStatus !== current.fulfilment_status &&
    !fulfilmentTransitions[current.fulfilment_status]?.includes(nextStatus)
  ) {
    return apiError(409, "FULFILMENT_TRANSITION_INVALID", "This seller fulfilment status transition is not allowed.");
  }
  const courierName = values.courier_name === undefined ? current.courier_name : (values.courier_name as string).trim();
  const trackingNumber = values.tracking_number === undefined ? current.tracking_number : (values.tracking_number as string).trim();
  if (nextStatus === "dispatched" && (!courierName || !trackingNumber)) {
    return apiError(400, "SHIPPING_REQUIRED", "Enter courier and tracking details before marking items dispatched.");
  }
  if (nextStatus === "delivered" && current.fulfilment_status !== "dispatched") {
    return apiError(409, "FULFILMENT_TRANSITION_INVALID", "Mark the seller fulfilment as dispatched before delivered.");
  }
  if (values.whatsapp_message_status === "sent" &&
      current.whatsapp_message_status !== "prepared" &&
      current.whatsapp_message_status !== "sent") {
    return apiError(409, "MESSAGE_NOT_PREPARED", "Prepare the WhatsApp message before marking it as sent.");
  }
  if (values.fulfilment_status === "sent" &&
      current.whatsapp_message_status !== "prepared" &&
      current.whatsapp_message_status !== "sent") {
    return apiError(409, "MESSAGE_NOT_PREPARED", "Prepare and send the WhatsApp message before marking seller notification as sent.");
  }

  const update: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (nextStatus !== undefined) update.fulfilment_status = nextStatus;
  if (values.whatsapp_message_status !== undefined) update.whatsapp_message_status = values.whatsapp_message_status;
  if (values.courier_name !== undefined) update.courier_name = courierName || null;
  if (values.tracking_number !== undefined) update.tracking_number = trackingNumber || null;
  if (values.expected_delivery_at !== undefined) {
    update.expected_delivery_at = values.expected_delivery_at === null
      ? null
      : new Date(values.expected_delivery_at as string).toISOString();
  }
  if (values.remarks !== undefined) update.remarks = (values.remarks as string).trim() || null;
  if (nextStatus === "sent") update.whatsapp_message_status = "sent";
  if (nextStatus === "sent" || values.whatsapp_message_status === "sent") update.notified_at = new Date().toISOString();
  if (nextStatus === "accepted") update.accepted_at = new Date().toISOString();
  if (nextStatus === "dispatched") update.dispatched_at = new Date().toISOString();
  if (nextStatus === "delivered") update.delivered_at = new Date().toISOString();

  const { data: updated, error: updateError } = await auth.supabase
    .from("seller_fulfilments")
    .update(update)
    .eq("id", fulfilmentId)
    .eq("order_id", id)
    .select("*")
    .single();
  if (updateError) {
    console.error("Could not update seller fulfilment.", updateError);
    return apiError(500, "SELLER_FULFILMENT_FAILED", "Could not update seller fulfilment.");
  }

  const description = nextStatus
    ? `Seller fulfilment status changed to ${nextStatus}.`
    : values.whatsapp_message_status === "sent"
      ? "Seller WhatsApp notification marked as sent by an administrator."
      : "Seller shipping details updated.";
  const recorded = await writeOrderActivity(auth.supabase, {
    order_id: id,
    event_type: nextStatus ? "seller_fulfilment_updated" : "seller_shipping_updated",
    description,
    actor_id: auth.user.id,
    details: {
      seller_id: current.seller_id,
      fulfilment_id: fulfilmentId,
      ...update,
    },
  });
  if (!recorded) {
    return apiError(500, "ORDER_AUDIT_FAILED", "Fulfilment was updated, but its activity could not be recorded.");
  }

  return apiSuccess(updated, "Seller fulfilment updated.");
}
