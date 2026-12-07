import { apiError, apiSuccess, readJsonObject, requireAdminApi } from "@/lib/admin-api";
import { refundStatuses, updateRefundStatus } from "@/lib/return-admin";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ refundId: string }> },
) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;

  const { refundId } = await params;
  const body = await readJsonObject(request);

  if (!body) {
    return apiError(400, "VALIDATION_ERROR", "Refund status update payload is required.");
  }

  const nextStatus = typeof body.refund_status === "string" ? body.refund_status : undefined;
  const reference = typeof body.transaction_reference === "string" ? body.transaction_reference : null;
  const remarks = typeof body.remarks === "string" ? body.remarks : null;

  if (nextStatus && !refundStatuses.includes(nextStatus as (typeof refundStatuses)[number])) {
    return apiError(400, "VALIDATION_ERROR", "Unsupported refund status.");
  }

  const updated = updateRefundStatus(refundId, {
    refund_status: nextStatus,
    transaction_reference: reference,
    remarks,
  });

  if (!updated) {
    return apiError(404, "REFUND_NOT_FOUND", "Refund record not found.");
  }

  return apiSuccess({ refund: updated }, "Refund status updated successfully.");
}
