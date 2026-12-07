import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import { isUuid, writeOrderActivity } from "@/lib/order-admin";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteContext) {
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
  if (typeof body !== "object" || body === null || Array.isArray(body) ||
      typeof (body as Record<string, unknown>).seller_id !== "string" ||
      !isUuid((body as Record<string, string>).seller_id)) {
    return apiError(400, "VALIDATION_ERROR", "Select a valid seller for this order.");
  }
  const sellerId = (body as Record<string, string>).seller_id;

  const [orderResult, sellerResult, itemsResult] = await Promise.all([
    auth.supabase.from("orders")
      .select("id,order_number,customer_name,customer_mobile,shipping_address,city,state,pincode,landmark")
      .eq("id", id).maybeSingle(),
    auth.supabase.from("sellers")
      .select("id,seller_name,seller_code,mobile_number")
      .eq("id", sellerId).maybeSingle(),
    auth.supabase.from("order_items")
      .select("id,product_name,sku,colour,size,quantity,unit_price,line_total,seller_id")
      .eq("order_id", id).eq("seller_id", sellerId),
  ]);
  if (orderResult.error || sellerResult.error || itemsResult.error) {
    console.error("Could not load data for seller notification.", {
      order: orderResult.error,
      seller: sellerResult.error,
      items: itemsResult.error,
    });
    return apiError(500, "SELLER_NOTIFICATION_FAILED", "Could not prepare seller notification.");
  }
  if (!orderResult.data) return apiError(404, "NOT_FOUND", "Order not found.");
  if (!sellerResult.data) return apiError(404, "SELLER_NOT_FOUND", "Seller not found.");
  const items = itemsResult.data ?? [];
  if (!items.length) return apiError(404, "SELLER_ITEMS_NOT_FOUND", "This seller has no items in the order.");

  const { data: existingFulfilment, error: existingFulfilmentError } = await auth.supabase
    .from("seller_fulfilments")
    .select("fulfilment_status,whatsapp_message_status")
    .eq("order_id", id)
    .eq("seller_id", sellerId)
    .maybeSingle();
  if (existingFulfilmentError) {
    console.error("Could not check existing seller fulfilment.", existingFulfilmentError);
    return apiError(500, "SELLER_FULFILMENT_FAILED", "Could not prepare seller fulfilment.");
  }
  const fulfilmentStatus =
    existingFulfilment?.fulfilment_status === "not_sent" ||
    existingFulfilment?.fulfilment_status === "message_prepared"
      ? "message_prepared"
      : existingFulfilment?.fulfilment_status ?? "message_prepared";

  const { data: fulfilment, error: fulfilmentError } = await auth.supabase
    .from("seller_fulfilments")
    .upsert(
      {
        order_id: id,
        seller_id: sellerId,
        fulfilment_status: fulfilmentStatus,
        whatsapp_message_status: "prepared",
      },
      { onConflict: "order_id,seller_id" },
    )
    .select("id,order_id,seller_id,fulfilment_status,whatsapp_message_status")
    .single();
  if (fulfilmentError) {
    console.error("Could not create seller fulfilment.", fulfilmentError);
    return apiError(500, "SELLER_FULFILMENT_FAILED", "Could not prepare seller fulfilment.");
  }

  const { error: linksError } = await auth.supabase
    .from("seller_fulfilment_items")
    .upsert(
      items.map((item) => ({
        seller_fulfilment_id: fulfilment.id,
        order_item_id: item.id,
        order_id: id,
        seller_id: sellerId,
        quantity: item.quantity,
      })),
      { onConflict: "seller_fulfilment_id,order_item_id", ignoreDuplicates: true },
    );
  if (linksError) {
    console.error("Could not link seller fulfilment items.", linksError);
    return apiError(500, "SELLER_FULFILMENT_ITEMS_FAILED", "Seller fulfilment was created, but its items could not be linked.");
  }

  const itemLines = items.map((item) =>
    `- ${item.product_name} | SKU ${item.sku} | ${item.colour}, ${item.size} | Qty ${item.quantity}`,
  );
  const address = [
    orderResult.data.shipping_address,
    orderResult.data.landmark,
    orderResult.data.city,
    orderResult.data.state,
    orderResult.data.pincode,
  ].filter(Boolean).join(", ");
  const message = [
    `Hello ${sellerResult.data.seller_name},`,
    `Please fulfil your items for order ${orderResult.data.order_number}.`,
    ...itemLines,
    `Customer: ${orderResult.data.customer_name}`,
    `Contact: ${orderResult.data.customer_mobile}`,
    `Delivery address: ${address}`,
    "Please confirm acceptance and share dispatch/tracking details.",
  ].join("\n");
  const rawDigits = (sellerResult.data.mobile_number ?? "").replace(/\D/g, "");
  if (rawDigits.length < 10 || rawDigits.length > 15) {
    return apiError(400, "SELLER_PHONE_UNAVAILABLE", "This seller does not have a valid mobile number for WhatsApp.");
  }
  const digits = rawDigits.length === 10 ? `91${rawDigits}` : rawDigits;
  const whatsappUrl = `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
  const recorded = await writeOrderActivity(auth.supabase, {
    order_id: id,
    event_type: "seller_message_prepared",
    description: `WhatsApp fulfilment message prepared for ${sellerResult.data.seller_name}.`,
    actor_id: auth.user.id,
    details: { seller_id: sellerId, fulfilment_id: fulfilment.id },
  });
  if (!recorded) {
    return apiError(500, "ORDER_AUDIT_FAILED", "Message prepared, but order activity could not be recorded.");
  }

  return apiSuccess({
    fulfilment_id: fulfilment.id,
    message,
    whatsapp_url: whatsappUrl,
    whatsapp_message_status: "prepared",
  }, "Seller message prepared. It is not marked as sent.");
}
