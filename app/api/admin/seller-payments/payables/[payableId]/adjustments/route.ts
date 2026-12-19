import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import {
  isMoney,
  isRecord,
  isUuid,
  rpcErrorResponse,
  validateText,
} from "@/lib/seller-payments";

type RouteContext = { params: Promise<{ payableId: string }> };

export async function POST(request: Request, { params }: RouteContext) {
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
    !["debit", "credit"].includes(String(body.adjustment_type)) ||
    !isMoney(body.amount) ||
    !validateText(body.reason, 1, 1000, true) ||
    !validateText(body.reference, 0, 200, false)
  ) {
    return apiError(400, "VALIDATION_ERROR", "Enter a valid adjustment type, amount, and reason.");
  }

  const { data, error } = await auth.supabase.rpc("admin_adjust_seller_order_payable", {
    p_payable_id: payableId,
    p_adjustment_type: body.adjustment_type,
    p_amount: body.amount,
    p_reason: String(body.reason).trim(),
    p_reference: typeof body.reference === "string" ? body.reference.trim() || null : null,
  });
  if (error) return rpcErrorResponse(error, "Adjusting seller payable");
  return apiSuccess({ adjustment_id: data }, "Seller payable adjustment recorded.", 201);
}
