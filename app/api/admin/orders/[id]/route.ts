import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import { isUuid } from "@/lib/order-admin";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { id } = await params;
  if (!isUuid(id)) return apiError(400, "VALIDATION_ERROR", "Invalid order ID.");

  const { data: order, error: orderError } = await auth.supabase
    .from("orders")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (orderError) {
    console.error("Could not load order details.", orderError);
    return apiError(500, "ORDER_LOAD_FAILED", "Could not load order details.");
  }
  if (!order) return apiError(404, "NOT_FOUND", "Order not found.");

  const [itemsResult, paymentsResult, historyResult, fulfilmentsResult, activityResult] =
    await Promise.all([
      auth.supabase.from("order_items").select("*").eq("order_id", id).order("created_at"),
      auth.supabase.from("order_payments").select("*").eq("order_id", id).order("created_at", { ascending: false }),
      auth.supabase.from("order_status_history").select("*").eq("order_id", id).order("created_at", { ascending: false }),
      auth.supabase.from("seller_fulfilments").select("*").eq("order_id", id).order("created_at"),
      auth.supabase.from("order_activity").select("*").eq("order_id", id).order("created_at", { ascending: false }),
    ]);
  if (itemsResult.error || paymentsResult.error || historyResult.error ||
      fulfilmentsResult.error || activityResult.error) {
    console.error("Could not load order related records.", {
      items: itemsResult.error,
      payments: paymentsResult.error,
      history: historyResult.error,
      fulfilments: fulfilmentsResult.error,
      activity: activityResult.error,
    });
    return apiError(500, "ORDER_LOAD_FAILED", "Could not load complete order details.");
  }

  const items = itemsResult.data ?? [];
  const fulfilments = fulfilmentsResult.data ?? [];
  const sellerIds = [...new Set([
    ...items.map((item) => item.seller_id),
    ...fulfilments.map((fulfilment) => fulfilment.seller_id),
  ])];
  const [sellersResult, fulfilmentItemsResult] = await Promise.all([
    sellerIds.length
      ? auth.supabase.from("sellers").select("id,seller_name,seller_code,mobile_number").in("id", sellerIds)
      : Promise.resolve({ data: [], error: null }),
    fulfilments.length
      ? auth.supabase.from("seller_fulfilment_items").select("*").eq("order_id", id)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (sellersResult.error || fulfilmentItemsResult.error) {
    console.error("Could not load order sellers and fulfilment items.", {
      sellers: sellersResult.error,
      fulfilmentItems: fulfilmentItemsResult.error,
    });
    return apiError(500, "ORDER_LOAD_FAILED", "Could not load seller fulfilment details.");
  }

  const sellers = sellersResult.data ?? [];
  return apiSuccess({
    order,
    items: items.map((item) => ({
      ...item,
      seller: sellers.find((seller) => seller.id === item.seller_id) ?? null,
    })),
    payments: paymentsResult.data ?? [],
    status_history: historyResult.data ?? [],
    fulfilments: fulfilments.map((fulfilment) => ({
      ...fulfilment,
      seller: sellers.find((seller) => seller.id === fulfilment.seller_id) ?? null,
      items: (fulfilmentItemsResult.data ?? []).filter(
        (item) => item.seller_fulfilment_id === fulfilment.id,
      ),
    })),
    activity: activityResult.data ?? [],
  });
}
