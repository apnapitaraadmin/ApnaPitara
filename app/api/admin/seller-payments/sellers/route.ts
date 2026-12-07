import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import { isDateOnly, parsePage } from "@/lib/seller-payments";

const pageSize = 25;
const paymentStatuses = ["all", "pending", "partially_paid", "fully_paid", "on_hold"] as const;

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;

  const params = new URL(request.url).searchParams;
  const page = parsePage(params.get("page"));
  const search = (params.get("search") ?? "")
    .trim()
    .slice(0, 100)
    .replace(/[^\p{L}\p{N} @._+-]/gu, " ");
  const status = params.get("status") ?? "all";
  const outstanding = params.get("outstanding") ?? "all";
  const sort = params.get("sort") ?? "outstanding";
  const paymentFrom = params.get("payment_from");
  const paymentTo = params.get("payment_to");
  if (
    page === null ||
    !paymentStatuses.includes(status as (typeof paymentStatuses)[number]) ||
    !["all", "positive", "zero"].includes(outstanding) ||
    !["outstanding", "name", "newest"].includes(sort) ||
    (paymentFrom !== null && !isDateOnly(paymentFrom)) ||
    (paymentTo !== null && !isDateOnly(paymentTo)) ||
    (paymentFrom !== null && paymentTo !== null && paymentFrom > paymentTo)
  ) {
    return apiError(400, "VALIDATION_ERROR", "Invalid seller settlement filters.");
  }

  let query = auth.supabase
    .from("admin_seller_payment_summaries")
    .select("*", { count: "exact" })
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (search) query = query.or(`seller_name.ilike.%${search}%,seller_code.ilike.%${search}%`);
  if (status !== "all") query = query.eq("payment_status", status);
  if (outstanding === "positive") query = query.gt("outstanding_balance", 0);
  if (outstanding === "zero") query = query.eq("outstanding_balance", 0);
  if (paymentFrom) query = query.gte("last_payment_date", paymentFrom);
  if (paymentTo) query = query.lte("last_payment_date", paymentTo);
  if (sort === "name") query = query.order("seller_name", { ascending: true });
  else if (sort === "newest") query = query.order("last_payment_date", { ascending: false, nullsFirst: false });
  else query = query.order("outstanding_balance", { ascending: false });

  const { data, error, count } = await query;
  if (error) {
    console.error("Could not load seller settlement list.", error);
    return apiError(500, "SELLER_LIST_FAILED", "Could not load seller settlement details.");
  }

  return apiSuccess({ sellers: data ?? [], total: count ?? 0, page, pageSize });
}
