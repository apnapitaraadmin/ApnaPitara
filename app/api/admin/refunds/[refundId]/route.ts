import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import { getRefundById } from "@/lib/return-admin";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ refundId: string }> },
) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;

  const { refundId } = await params;
  const item = getRefundById(refundId);

  if (!item) {
    return apiError(404, "REFUND_NOT_FOUND", "Refund record not found.");
  }

  return apiSuccess({ refund: item });
}
