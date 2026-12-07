import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import { isUuid } from "@/lib/customer-admin";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: RouteContext) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { id } = await params;
  if (!isUuid(id)) return apiError(400, "VALIDATION_ERROR", "Invalid customer ID.");
  const page = Number(new URL(request.url).searchParams.get("page") ?? "1");
  const pageSize = 25;
  if (!Number.isSafeInteger(page) || page < 1 || page > 100_000) {
    return apiError(400, "VALIDATION_ERROR", "Invalid page number.");
  }

  const { data, error, count } = await auth.supabase.from("orders")
    .select("id,order_number,created_at,total_amount,payment_status,order_status", { count: "exact" })
    .eq("customer_id", id)
    .order("created_at", { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (error) {
    console.error("Could not load customer order history.", error);
    return apiError(500, "CUSTOMER_ORDERS_FAILED", "Could not load customer order history.");
  }
  const orders = data ?? [];
  const itemResult = orders.length
    ? await auth.supabase.from("order_items").select("order_id,quantity").in("order_id", orders.map((order) => order.id))
    : { data: [], error: null };
  if (itemResult.error) {
    console.error("Could not load customer order item counts.", itemResult.error);
    return apiError(500, "CUSTOMER_ORDERS_FAILED", "Could not load order item counts.");
  }
  const itemCounts = new Map<string, number>();
  for (const item of itemResult.data ?? []) {
    itemCounts.set(item.order_id, (itemCounts.get(item.order_id) ?? 0) + item.quantity);
  }
  return apiSuccess({
    orders: orders.map((order) => ({ ...order, total_items: itemCounts.get(order.id) ?? 0 })),
    total: count ?? 0,
    page,
    pageSize,
  });
}
