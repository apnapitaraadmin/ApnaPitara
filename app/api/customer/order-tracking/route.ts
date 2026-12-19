import { apiError, apiSuccess, readJsonObject, requireUserApi } from "@/lib/admin-api";

export async function POST(request: Request) {
  const auth = await requireUserApi();
  if ("response" in auth) return auth.response;

  const body = await readJsonObject(request);
  const orderNumber =
    typeof body?.orderNumber === "string" ? body.orderNumber.trim() : "";
  const mobile = typeof body?.mobile === "string" ? body.mobile.trim() : "";

  if (
    !/^[A-Za-z0-9][A-Za-z0-9-]{3,39}$/.test(orderNumber) ||
    !/^[0-9]{10}$/.test(mobile)
  ) {
    return apiError(
      400,
      "VALIDATION_ERROR",
      "Enter a valid order number and 10-digit registered mobile number.",
    );
  }

  if (
    auth.user.phone_confirmed_at == null ||
    auth.user.phone !== `+91${mobile}`
  ) {
    return apiError(
      403,
      "VERIFIED_PHONE_REQUIRED",
      "Sign in with OTP using the registered mobile number for this order.",
    );
  }

  const { data, error } = await auth.supabase.rpc("track_customer_order", {
    p_order_number: orderNumber,
    p_mobile: mobile,
  });

  if (error) {
    console.error("Could not look up the customer's order status.", error);
    return apiError(
      500,
      "ORDER_TRACKING_FAILED",
      "Order tracking is temporarily unavailable. Please try again.",
    );
  }

  if (!data) {
    return apiError(
      404,
      "ORDER_NOT_FOUND",
      "No order matching those details was found.",
    );
  }

  return apiSuccess(data);
}
