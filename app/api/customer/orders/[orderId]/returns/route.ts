import { apiError, apiSuccess, readJsonObject, requireUserApi } from "@/lib/admin-api";
import { createReturnRequest } from "@/lib/return-admin";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ orderId: string }> },
) { 
  const auth = await requireUserApi();
  if ("response" in auth) return auth.response;
  
  const { orderId } = await params;
  const body = await readJsonObject(request);

  if (!body) {
    return apiError(400, "VALIDATION_ERROR", "Return request payload is required.");
  }

  const returnReason = typeof body.return_reason === "string" ? body.return_reason.trim() : "";
  const quantity = typeof body.requested_quantity === "number" ? body.requested_quantity : Number(body.requested_quantity);
  const productName = typeof body.product_name === "string" ? body.product_name.trim() : "";
  const sku = typeof body.sku === "string" ? body.sku.trim() : "";
  const colour = typeof body.colour === "string" ? body.colour.trim() : "";
  const size = typeof body.size === "string" ? body.size.trim() : "";
  const customerName = typeof body.customer_name === "string" ? body.customer_name.trim() : "";
  const customerMobile = typeof body.customer_mobile === "string" ? body.customer_mobile.trim() : "";
  const sellerId = typeof body.seller_id === "string" ? body.seller_id.trim() : "";
  const sellerName = typeof body.seller_name === "string" ? body.seller_name.trim() : "";
  const sellerCode = typeof body.seller_code === "string" ? body.seller_code.trim() : "";

  if (!returnReason || !productName || !sku || !customerName || !customerMobile || !sellerId || !sellerName || !sellerCode) {
    return apiError(400, "VALIDATION_ERROR", "Return request details are incomplete.");
  }

  if (!Number.isFinite(quantity) || quantity <= 0) {
    return apiError(400, "VALIDATION_ERROR", "Requested quantity must be greater than zero.");
  }

  const returnRequest = createReturnRequest({
    orderId,
    orderNumber: typeof body.order_number === "string" ? body.order_number : `AP-${orderId.slice(0, 6).toUpperCase()}`,
    customerId: typeof body.customer_id === "string" ? body.customer_id : `customer-${Date.now().toString(36)}`,
    customerName,
    customerMobile,
    customerEmail: typeof body.customer_email === "string" ? body.customer_email : null,
    sellerId,
    sellerName,
    sellerCode,
    productName,
    sku,
    colour,
    size,
    returnReason,
    customerDescription: typeof body.customer_description === "string" ? body.customer_description : null,
    requestedQuantity: Math.floor(quantity),
    requestedResolution: body.requested_resolution === "exchange" ? "exchange" : "refund",
    paymentMethod: typeof body.payment_method === "string" ? body.payment_method : "UPI",
    shippingAddress: typeof body.shipping_address === "string" ? body.shipping_address : "",
    pickupAddress: typeof body.pickup_address === "string" ? body.pickup_address : "",
  });

  return apiSuccess({ returnRequest }, "Return request created successfully.");
}
