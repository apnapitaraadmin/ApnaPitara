import { apiError, apiSuccess, readJsonObject, requireAdminApi } from "@/lib/admin-api";
import { returnStatuses, refundStatuses, updateReturnStatus } from "@/lib/return-admin";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ returnId: string }> },
) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;

  const { returnId } = await params;
  const body = await readJsonObject(request);

  if (!body) {
    return apiError(400, "VALIDATION_ERROR", "Return status update payload is required.");
  }

  const nextReturnStatus = typeof body.return_status === "string" ? body.return_status : undefined;
  const nextRefundStatus = typeof body.refund_status === "string" ? body.refund_status : undefined;
  const approvedQuantity = typeof body.approved_quantity === "number" ? body.approved_quantity : undefined;
  const approvedRefundAmount = typeof body.approved_refund_amount === "number" ? body.approved_refund_amount : undefined;
  const rejectionReason = typeof body.rejection_reason === "string" ? body.rejection_reason : null;
  const remarks = typeof body.remarks === "string" ? body.remarks : null;

  if (nextReturnStatus && !returnStatuses.includes(nextReturnStatus as (typeof returnStatuses)[number])) {
    return apiError(400, "VALIDATION_ERROR", "Unsupported return status.");
  }

  if (nextRefundStatus && !refundStatuses.includes(nextRefundStatus as (typeof refundStatuses)[number])) {
    return apiError(400, "VALIDATION_ERROR", "Unsupported refund status.");
  }

  const updated = updateReturnStatus(returnId, {
    return_status: nextReturnStatus,
    refund_status: nextRefundStatus,
    approved_quantity: approvedQuantity,
    approved_refund_amount: approvedRefundAmount,
    rejection_reason: rejectionReason,
    remarks,
  });

  if (!updated) {
    return apiError(404, "RETURN_NOT_FOUND", "Return request not found.");
  }

  return apiSuccess({ returnRequest: updated }, "Return status updated successfully.");
}
