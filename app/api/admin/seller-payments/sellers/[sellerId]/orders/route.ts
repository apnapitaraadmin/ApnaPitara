import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import { isUuid, parsePage } from "@/lib/seller-payments";

const pageSize = 25;

type RouteContext = { params: Promise<{ sellerId: string }> };

export async function GET(request: Request, { params }: RouteContext) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { sellerId } = await params;
  if (!isUuid(sellerId)) return apiError(400, "VALIDATION_ERROR", "Invalid seller ID.");
  const page = parsePage(new URL(request.url).searchParams.get("page"));
  if (page === null) return apiError(400, "VALIDATION_ERROR", "Invalid page number.");

  const { data, error, count } = await auth.supabase
    .from("admin_seller_order_payable_balances")
    .select("*", { count: "exact" })
    .eq("seller_id", sellerId)
    .order("order_created_at", { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1);
  if (error) {
    console.error("Could not load seller order payables.", error);
    return apiError(500, "SELLER_ORDERS_FAILED", "Could not load seller order settlement details.");
  }

  const orderIds = (data ?? []).map((payable) => payable.order_id);
  const { data: items, error: itemsError } = orderIds.length
    ? await auth.supabase
        .from("order_items")
        .select("id,order_id,product_name,sku,colour,size,quantity,unit_price,line_total")
        .eq("seller_id", sellerId)
        .in("order_id", orderIds)
        .order("created_at", { ascending: true })
    : { data: [], error: null };
  if (itemsError) {
    console.error("Could not load seller order item snapshots.", itemsError);
    return apiError(500, "SELLER_ORDERS_FAILED", "Could not load seller order item details.");
  }

  return apiSuccess({
    orders: (data ?? []).map((payable) => ({
      ...payable,
      items: (items ?? []).filter((item) => item.order_id === payable.order_id),
    })),
    total: count ?? 0,
    page,
    pageSize,
  });
}
