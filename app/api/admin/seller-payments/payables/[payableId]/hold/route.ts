import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import { isRecord, isUuid, rpcErrorResponse, validateText } from "@/lib/seller-payments";

type RouteContext = { params: Promise<{ payableId: string }> };

export async function PATCH(request: Request, { params }: RouteContext) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { payableId } = await params;
  if (!isUuid(payableId)) return apiError(400, "VALIDATION_ERROR", "Invalid payable ID.");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "A JSON request body is required.");
  }
  if (
    !isRecord(body) ||
    typeof body.is_on_hold !== "boolean" ||
    !validateText(body.reason, 0, 1000, false) ||
    (body.is_on_hold && typeof body.reason === "string" && !body.reason.trim())
  ) {
    return apiError(400, "VALIDATION_ERROR", "Provide a hold reason or choose to release the hold.");
  }

  const { error } = await auth.supabase.rpc("admin_set_seller_payable_hold", {
    p_payable_id: payableId,
    p_is_on_hold: body.is_on_hold,
    p_reason: typeof body.reason === "string" ? body.reason.trim() || null : null,
  });
  if (error) return rpcErrorResponse(error, "Updating seller payable hold");
  return apiSuccess(null, body.is_on_hold ? "Seller payable placed on hold." : "Seller payable hold released.");
}
