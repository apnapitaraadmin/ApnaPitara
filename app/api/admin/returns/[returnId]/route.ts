import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import { getReturnRequestById } from "@/lib/return-admin";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ returnId: string }> },
) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;

  const { returnId } = await params;
  const item = getReturnRequestById(returnId);

  if (!item) {
    return apiError(404, "RETURN_NOT_FOUND", "Return request not found.");
  }

  return apiSuccess({
    returnRequest: {
      ...item,
      dashboard: {
        returnStatus: item.return_status,
        refundStatus: item.refund_status,
        requestedResolution: item.requested_resolution,
      },
    },
  });
}
