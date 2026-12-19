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

  const { data, error } = await auth.supabase.rpc("admin_list_unreconciled_seller_orders", {
    p_seller_id: sellerId,
    p_limit: pageSize,
    p_offset: (page - 1) * pageSize,
  });
  if (error) {
    console.error("Could not load unreconciled seller orders.", error);
    return apiError(500, "SELLER_RECONCILIATION_LOOKUP_FAILED", "Could not load orders for reconciliation.");
  }

  return apiSuccess({
    orders: data ?? [],
    total: data?.[0]?.total_count ?? 0,
    page,
    pageSize,
  });
}
