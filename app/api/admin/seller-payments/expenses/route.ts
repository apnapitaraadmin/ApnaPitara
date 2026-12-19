import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import { isMoney, isRecord, isUuid, parsePage, rpcErrorResponse, validateText } from "@/lib/seller-payments";

const pageSize = 25;

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const params = new URL(request.url).searchParams;
  const page = parsePage(params.get("page"));
  const orderId = params.get("order_id");
  const sellerId = params.get("seller_id");
  if (page === null || (orderId && !isUuid(orderId)) || (sellerId && !isUuid(sellerId))) {
    return apiError(400, "VALIDATION_ERROR", "Invalid expense filters.");
  }

  let query = auth.supabase
    .from("seller_expenses")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (orderId) query = query.eq("order_id", orderId);
  if (sellerId) query = query.eq("seller_id", sellerId);
  const { data, error, count } = await query;
  if (error) {
    console.error("Could not load seller expenses.", error);
    return apiError(500, "SELLER_EXPENSES_FAILED", "Could not load seller expenses.");
  }
  return apiSuccess({ expenses: data ?? [], total: count ?? 0, page, pageSize });
}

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
    !isUuid(body.order_id) ||
    (body.seller_id !== null && body.seller_id !== undefined && !isUuid(body.seller_id)) ||
    !["shipping", "packaging", "other"].includes(String(body.expense_type)) ||
    !isMoney(body.amount) ||
    !validateText(body.remarks, 1, 1000, true)
  ) {
    return apiError(400, "VALIDATION_ERROR", "Enter a valid order, expense type, amount, and remarks.");
  }

  const { data, error } = await auth.supabase.rpc("admin_record_seller_expense", {
    p_order_id: body.order_id,
    p_seller_id: isUuid(body.seller_id) ? body.seller_id : null,
    p_expense_type: body.expense_type,
    p_amount: body.amount,
    p_remarks: String(body.remarks).trim(),
  });
  if (error) return rpcErrorResponse(error, "Recording seller expense");
  return apiSuccess({ expense_id: data }, "Seller expense recorded successfully.", 201);
}
