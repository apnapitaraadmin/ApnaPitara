import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import { isUuid } from "@/lib/seller-payments";

type RouteContext = { params: Promise<{ sellerId: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { sellerId } = await params;
  if (!isUuid(sellerId)) return apiError(400, "VALIDATION_ERROR", "Invalid seller ID.");

  const [summaryResult, paymentResult, activityResult] = await Promise.all([
    auth.supabase
      .from("admin_seller_payment_summaries")
      .select("*")
      .eq("seller_id", sellerId)
      .maybeSingle(),
    auth.supabase
      .from("seller_payments")
      .select("id,payment_reference,payment_amount,payment_date,payment_mode,transaction_reference,payment_status,created_at")
      .eq("seller_id", sellerId)
      .order("created_at", { ascending: false })
      .limit(10),
    auth.supabase
      .from("seller_settlement_activity")
      .select("id,event_type,description,details,created_at")
      .eq("seller_id", sellerId)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  if (summaryResult.error || paymentResult.error || activityResult.error) {
    console.error("Could not load seller financial details.", {
      summary: summaryResult.error,
      payments: paymentResult.error,
      activity: activityResult.error,
    });
    return apiError(500, "SELLER_DETAILS_FAILED", "Could not load seller financial details.");
  }
  if (!summaryResult.data) {
    const { data: seller, error } = await auth.supabase
      .from("sellers")
      .select("id,seller_code,seller_name,mobile_number,email,address,status")
      .eq("id", sellerId)
      .maybeSingle();
    if (error) {
      console.error("Could not load seller for reconciliation.", error);
      return apiError(500, "SELLER_DETAILS_FAILED", "Could not load seller details.");
    }
    if (!seller) return apiError(404, "NOT_FOUND", "Seller not found.");
    return apiSuccess({
      seller: {
        seller_id: seller.id,
        seller_code: seller.seller_code,
        seller_name: seller.seller_name,
        mobile_number: seller.mobile_number,
        email: seller.email,
        address: seller.address,
        seller_status: seller.status,
        total_orders: 0,
        total_products_sold: 0,
        total_payable: 0,
        total_paid: 0,
        outstanding_balance: 0,
        unsettled_orders: 0,
        last_payment_date: null,
      },
      recent_payments: [],
      activity: [],
    });
  }

  return apiSuccess({
    seller: summaryResult.data,
    recent_payments: paymentResult.data ?? [],
    activity: activityResult.data ?? [],
  });
}
