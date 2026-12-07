import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import { isRecord, isUuid, rpcErrorResponse, validateText } from "@/lib/seller-payments";

type RouteContext = { params: Promise<{ paymentId: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { paymentId } = await params;
  if (!isUuid(paymentId)) return apiError(400, "VALIDATION_ERROR", "Invalid payment ID.");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "A JSON request body is required.");
  }
  if (
    !isRecord(body) ||
    !validateText(body.reason, 1, 1000, true) ||
    !validateText(body.reference, 0, 200, false)
  ) {
    return apiError(400, "VALIDATION_ERROR", "A reversal reason is required.");
  }

  const { error } = await auth.supabase.rpc("admin_reverse_seller_payment", {
    p_payment_id: paymentId,
    p_reason: String(body.reason).trim(),
    p_reference: typeof body.reference === "string" ? body.reference.trim() || null : null,
  });
  if (error) return rpcErrorResponse(error, "Reversing seller payment");
  return apiSuccess(null, "Seller payment reversed with an audit record.");
}
