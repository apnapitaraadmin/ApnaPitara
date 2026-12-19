import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import { isDateOnly, isUuid, parsePage } from "@/lib/seller-payments";

const pageSize = 25;

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const params = new URL(request.url).searchParams;
  const page = parsePage(params.get("page"));
  const sellerId = params.get("seller_id");
  const status = params.get("status") ?? "all";
  const from = params.get("from");
  const to = params.get("to");
  if (
    page === null ||
    (sellerId !== null && !isUuid(sellerId)) ||
    !["all", "recorded", "reversed"].includes(status) ||
    (from !== null && !isDateOnly(from)) ||
    (to !== null && !isDateOnly(to)) ||
    (from !== null && to !== null && from > to)
  ) {
    return apiError(400, "VALIDATION_ERROR", "Invalid payment history filters.");
  }

  let query = auth.supabase
    .from("seller_payments")
    .select("id,seller_id,payment_reference,payment_amount,payment_date,payment_mode,transaction_reference,payment_status,remarks,recorded_by,created_at,reversed_at,reversed_by,reversal_reason", { count: "exact" })
    .order("payment_date", { ascending: false })
    .order("created_at", { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (sellerId) query = query.eq("seller_id", sellerId);
  if (status !== "all") query = query.eq("payment_status", status);
  if (from) query = query.gte("payment_date", from);
  if (to) query = query.lte("payment_date", to);

  const { data, error, count } = await query;
  if (error) {
    console.error("Could not load seller payment history.", error);
    return apiError(500, "PAYMENT_HISTORY_FAILED", "Could not load seller payment history.");
  }
  const sellerIds = [...new Set((data ?? []).map((payment) => payment.seller_id))];
  const { data: sellers, error: sellersError } = sellerIds.length
    ? await auth.supabase
        .from("sellers")
        .select("id,seller_code,seller_name")
        .in("id", sellerIds)
    : { data: [], error: null };
  if (sellersError) {
    console.error("Could not load sellers for payment history.", sellersError);
    return apiError(500, "PAYMENT_HISTORY_FAILED", "Could not load seller names for payment history.");
  }
  return apiSuccess({
    payments: (data ?? []).map((payment) => ({
      ...payment,
      seller: (sellers ?? []).find((seller) => seller.id === payment.seller_id) ?? null,
    })),
    total: count ?? 0,
    page,
    pageSize,
  });
}
