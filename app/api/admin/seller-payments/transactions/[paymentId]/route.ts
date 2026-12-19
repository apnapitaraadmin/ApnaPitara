import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import { isUuid } from "@/lib/seller-payments";

type RouteContext = { params: Promise<{ paymentId: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { paymentId } = await params;
  if (!isUuid(paymentId)) return apiError(400, "VALIDATION_ERROR", "Invalid payment ID.");

  const { data: payment, error: paymentError } = await auth.supabase
    .from("seller_payments")
    .select("*")
    .eq("id", paymentId)
    .maybeSingle();
  if (paymentError) {
    console.error("Could not load seller payment details.", paymentError);
    return apiError(500, "PAYMENT_DETAILS_FAILED", "Could not load seller payment details.");
  }
  if (!payment) return apiError(404, "NOT_FOUND", "Seller payment not found.");

  const [sellerResult, allocationsResult, activityResult] = await Promise.all([
    auth.supabase.from("sellers").select("id,seller_code,seller_name").eq("id", payment.seller_id).maybeSingle(),
    auth.supabase
      .from("seller_payment_allocations")
      .select("seller_order_payable_id,allocated_amount")
      .eq("seller_payment_id", paymentId),
    auth.supabase
      .from("seller_settlement_activity")
      .select("event_type,description,details,created_at,actor_id")
      .eq("seller_payment_id", paymentId)
      .order("created_at", { ascending: false }),
  ]);
  if (sellerResult.error || allocationsResult.error || activityResult.error) {
    console.error("Could not load seller payment related records.", {
      seller: sellerResult.error,
      allocations: allocationsResult.error,
      activity: activityResult.error,
    });
    return apiError(500, "PAYMENT_DETAILS_FAILED", "Could not load complete payment details.");
  }

  const allocations = allocationsResult.data ?? [];
  const payableIds = allocations.map((allocation) => allocation.seller_order_payable_id);
  const { data: payables, error: payablesError } = payableIds.length
    ? await auth.supabase
        .from("admin_seller_order_payable_balances")
        .select("id,order_id,order_number,total_payable,amount_paid,outstanding_amount,settlement_status")
        .in("id", payableIds)
    : { data: [], error: null };
  if (payablesError) {
    console.error("Could not load seller payment allocations.", payablesError);
    return apiError(500, "PAYMENT_DETAILS_FAILED", "Could not load payment allocations.");
  }

  let proofUrl: string | null = null;
  if (payment.payment_proof_path) {
    const objectPath = payment.payment_proof_path.replace(/^seller-payment-proofs\//, "");
    const { data, error } = await auth.supabase.storage
      .from("seller-payment-proofs")
      .createSignedUrl(objectPath, 60);
    if (error) {
      console.error("Could not create a private seller payment proof URL.", error);
      return apiError(500, "PAYMENT_PROOF_FAILED", "Could not open the payment proof.");
    }
    proofUrl = data.signedUrl;
  }

  return apiSuccess({
    payment,
    seller: sellerResult.data,
    allocations: allocations.map((allocation) => ({
      ...allocation,
      payable: (payables ?? []).find((payable) => payable.id === allocation.seller_order_payable_id) ?? null,
    })),
    activity: activityResult.data ?? [],
    proof_url: proofUrl,
  });
}
