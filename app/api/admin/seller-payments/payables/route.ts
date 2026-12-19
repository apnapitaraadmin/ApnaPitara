import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import {
  isMoney,
  isRecord,
  isUuid,
  rpcErrorResponse,
  validateText,
} from "@/lib/seller-payments";

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "A JSON request body is required.");
  }
  if (
    !isRecord(body) ||
    !isUuid(body.seller_id) ||
    !isUuid(body.order_id) ||
    !isMoney(body.payable_amount) ||
    !validateText(body.reconciliation_note, 1, 1000, true)
  ) {
    return apiError(400, "VALIDATION_ERROR", "Seller, order, payable amount, and reconciliation note are required.");
  }

  const { data, error } = await auth.supabase.rpc("admin_reconcile_seller_order_payable", {
    p_seller_id: body.seller_id,
    p_order_id: body.order_id,
    p_payable_amount: body.payable_amount,
    p_reconciliation_note: String(body.reconciliation_note).trim(),
  });
  if (error) return rpcErrorResponse(error, "Reconciling seller order payable");
  return apiSuccess({ payable_id: data }, "Seller payable reconciled successfully.", 201);
}
