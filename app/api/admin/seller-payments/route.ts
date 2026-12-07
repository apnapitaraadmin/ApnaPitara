import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import {
  isDateOnly,
  isMoney,
  isRecord,
  isUuid,
  readProofPath,
  rpcErrorResponse,
  sellerPaymentModes,
  validateText,
} from "@/lib/seller-payments";

export async function GET() {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;

  const { data, error } = await auth.supabase
    .from("admin_seller_payment_dashboard")
    .select("*")
    .single();
  if (error) {
    console.error("Could not load seller payment dashboard.", {
      dashboard: error,
    });
    return apiError(500, "SELLER_PAYMENT_DASHBOARD_FAILED", "Could not load seller settlement totals.");
  }

  return apiSuccess(data);
}

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "A JSON request body is required.");
  }
  if (!isRecord(body)) {
    return apiError(400, "VALIDATION_ERROR", "Seller payment details are required.");
  }

  const allocations = body.allocations;
  if (
    !isUuid(body.seller_id) ||
    !isMoney(body.payment_amount) ||
    !isDateOnly(body.payment_date) ||
    typeof body.payment_mode !== "string" ||
    !sellerPaymentModes.includes(body.payment_mode as (typeof sellerPaymentModes)[number]) ||
    !isUuid(body.idempotency_key) ||
    !Array.isArray(allocations) ||
    allocations.length < 1 ||
    allocations.length > 100 ||
    !validateText(body.transaction_reference, 0, 200, false) ||
    !validateText(body.remarks, 0, 1000, false)
  ) {
    return apiError(400, "VALIDATION_ERROR", "Check the seller, amount, date, mode, allocations, and remarks.");
  }

  const proofPath = readProofPath(body.payment_proof_path, body.seller_id, body.idempotency_key);
  if (proofPath === undefined) {
    return apiError(400, "VALIDATION_ERROR", "The payment proof path is invalid.");
  }

  const normalizedAllocations: { seller_order_payable_id: string; allocated_amount: number }[] = [];
  for (const allocation of allocations) {
    if (
      !isRecord(allocation) ||
      !isUuid(allocation.seller_order_payable_id) ||
      !isMoney(allocation.allocated_amount)
    ) {
      return apiError(400, "VALIDATION_ERROR", "Every allocation must include a valid payable and positive amount.");
    }
    normalizedAllocations.push({
      seller_order_payable_id: allocation.seller_order_payable_id,
      allocated_amount: allocation.allocated_amount,
    });
  }

  if (proofPath) {
    const folder = `${body.seller_id}/${body.idempotency_key}`;
    const { data: proofFiles, error: proofError } = await auth.supabase.storage
      .from("seller-payment-proofs")
      .list(folder, { limit: 100 });
    if (proofError) {
      console.error("Could not verify uploaded seller payment proof.", proofError);
      return apiError(500, "PAYMENT_PROOF_LOOKUP_FAILED", "Could not verify the uploaded payment proof.");
    }
    if (!proofFiles?.some((file) => `${folder}/${file.name}` === proofPath.slice("seller-payment-proofs/".length))) {
      return apiError(400, "VALIDATION_ERROR", "The uploaded payment proof could not be found.");
    }
  }

  const { data, error } = await auth.supabase.rpc("admin_record_seller_payment", {
    p_seller_id: body.seller_id,
    p_payment_amount: body.payment_amount,
    p_payment_date: body.payment_date,
    p_payment_mode: body.payment_mode,
    p_transaction_reference:
      typeof body.transaction_reference === "string" ? body.transaction_reference.trim() || null : null,
    p_payment_proof_path: proofPath,
    p_idempotency_key: body.idempotency_key,
    p_remarks: typeof body.remarks === "string" ? body.remarks.trim() || null : null,
    p_allocations: normalizedAllocations,
  });
  if (error) return rpcErrorResponse(error, "Recording seller payment");

  const result = Array.isArray(data) ? data[0] : data;
  return apiSuccess(result, "Seller payment recorded successfully.", 201);
}
