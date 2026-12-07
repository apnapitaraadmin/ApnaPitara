import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import { orderStatuses, paymentStatuses } from "@/lib/order-admin";

const pageSize = 25;

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;

  const params = new URL(request.url).searchParams;
  const search = (params.get("search") ?? "").trim().slice(0, 100).replace(/[%_,()]/g, " ");
  const status = params.get("status") ?? "all";
  const paymentStatus = params.get("payment_status") ?? "all";
  const sellerId = params.get("seller_id") ?? "";
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const page = Number(params.get("page") ?? "1");

  if (
    !Number.isSafeInteger(page) || page < 1 || page > 100_000 ||
    (status !== "all" && !orderStatuses.includes(status as typeof orderStatuses[number])) ||
    (paymentStatus !== "all" && !paymentStatuses.includes(paymentStatus as typeof paymentStatuses[number])) ||
    (sellerId && !/^[0-9a-f-]{36}$/i.test(sellerId)) ||
    (from && !/^\d{4}-\d{2}-\d{2}$/.test(from)) ||
    (to && !/^\d{4}-\d{2}-\d{2}$/.test(to)) ||
    (from && Number.isNaN(Date.parse(`${from}T00:00:00Z`))) ||
    (to && Number.isNaN(Date.parse(`${to}T00:00:00Z`))) ||
    (from && to && from > to)
  ) {
    return apiError(400, "VALIDATION_ERROR", "Invalid order filters.");
  }

  let sellerOrderIds: string[] | null = null;
  if (sellerId) {
    const { data, error } = await auth.supabase
      .from("order_items")
      .select("order_id")
      .eq("seller_id", sellerId);
    if (error) {
      console.error("Could not filter orders by seller.", error);
      return apiError(500, "ORDER_LIST_FAILED", "Could not load orders.");
    }
    sellerOrderIds = [...new Set((data ?? []).map((item) => item.order_id))];
    if (!sellerOrderIds.length) {
      return apiSuccess({ orders: [], total: 0, page, pageSize });
    }
  }

  let searchOrderIds: string[] | null = null;
  if (search) {
    const pattern = `%${search}%`;
    const [numberResult, nameResult, mobileResult] = await Promise.all([
      auth.supabase.from("orders").select("id").ilike("order_number", pattern),
      auth.supabase.from("orders").select("id").ilike("customer_name", pattern),
      auth.supabase.from("orders").select("id").ilike("customer_mobile", pattern),
    ]);
    if (numberResult.error || nameResult.error || mobileResult.error) {
      console.error("Could not search orders.", {
        orderNumber: numberResult.error,
        customerName: nameResult.error,
        customerMobile: mobileResult.error,
      });
      return apiError(500, "ORDER_SEARCH_FAILED", "Could not search orders.");
    }
    searchOrderIds = [...new Set([
      ...(numberResult.data ?? []).map((order) => order.id),
      ...(nameResult.data ?? []).map((order) => order.id),
      ...(mobileResult.data ?? []).map((order) => order.id),
    ])];
    if (!searchOrderIds.length) {
      return apiSuccess({ orders: [], total: 0, page, pageSize });
    }
  }

  let query = auth.supabase
    .from("orders")
    .select(
      "id,order_number,customer_name,customer_mobile,customer_email,subtotal,discount_amount,shipping_charge,total_amount,payment_method,payment_status,order_status,created_at",
      { count: "exact" },
    )
    .order("created_at", { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (status !== "all") query = query.eq("order_status", status);
  if (paymentStatus !== "all") query = query.eq("payment_status", paymentStatus);
  if (sellerOrderIds) query = query.in("id", sellerOrderIds);
  if (searchOrderIds) query = query.in("id", searchOrderIds);
  if (from) query = query.gte("created_at", `${from}T00:00:00.000Z`);
  if (to) {
    const dayAfterTo = new Date(Date.parse(`${to}T00:00:00.000Z`) + 24 * 60 * 60 * 1000).toISOString();
    query = query.lt("created_at", dayAfterTo);
  }

  const { data: orders, error, count } = await query;
  if (error) {
    console.error("Could not load admin orders.", error);
    return apiError(500, "ORDER_LIST_FAILED", "Could not load orders.");
  }

  const orderIds = (orders ?? []).map((order) => order.id);
  const itemResult = orderIds.length
    ? await auth.supabase.from("order_items").select("order_id,quantity").in("order_id", orderIds)
    : { data: [], error: null };
  if (itemResult.error) {
    console.error("Could not load order item counts.", itemResult.error);
    return apiError(500, "ORDER_LIST_FAILED", "Could not load order item counts.");
  }
  const itemCounts = new Map<string, number>();
  for (const item of itemResult.data ?? []) {
    itemCounts.set(item.order_id, (itemCounts.get(item.order_id) ?? 0) + item.quantity);
  }

  return apiSuccess({
    orders: (orders ?? []).map((order) => ({
      ...order,
      total_items: itemCounts.get(order.id) ?? 0,
    })),
    total: count ?? 0,
    page,
    pageSize,
  });
}
