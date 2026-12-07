import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";

export async function GET() {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;

  const [settlementResult, expenseResult] = await Promise.all([
    auth.supabase.from("admin_seller_payment_dashboard").select("*").single(),
    auth.supabase.from("admin_seller_expense_dashboard").select("*").single(),
  ]);
  if (settlementResult.error || expenseResult.error) {
    console.error("Could not load seller settlement report.", {
      settlements: settlementResult.error,
      expenses: expenseResult.error,
    });
    return apiError(500, "SELLER_REPORT_FAILED", "Could not load seller settlement reports.");
  }

  return apiSuccess({
    settlements: settlementResult.data,
    expenses: expenseResult.data,
    profit: {
      status: "unavailable",
      amount: null,
      reason:
        "A verified per-seller net-revenue, discount attribution, refund, tax, and payment-fee source is not present in the inspected application schema. No profit is inferred from customer order totals.",
    },
  });
}
