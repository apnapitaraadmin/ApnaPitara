import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";
import { isUuid } from "@/lib/seller-payments";

const allowedTypes = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["application/pdf", "pdf"],
]);
const maximumSize = 8 * 1024 * 1024;

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "A multipart upload is required.");
  }
  const sellerId = formData.get("seller_id");
  const idempotencyKey = formData.get("idempotency_key");
  const file = formData.get("file");
  if (
    !isUuid(sellerId) ||
    !isUuid(idempotencyKey) ||
    !(file instanceof File) ||
    file.size < 1 ||
    file.size > maximumSize ||
    !allowedTypes.has(file.type)
  ) {
    return apiError(400, "VALIDATION_ERROR", "Choose a JPG, PNG, WebP, or PDF proof up to 8 MB.");
  }

  const extension = allowedTypes.get(file.type);
  if (!extension) return apiError(400, "VALIDATION_ERROR", "Unsupported payment proof format.");
  const objectName = `${crypto.randomUUID()}.${extension}`;
  const path = `${sellerId}/${idempotencyKey}/${objectName}`;
  const { error } = await auth.supabase.storage
    .from("seller-payment-proofs")
    .upload(path, file, { contentType: file.type, upsert: false });
  if (error) {
    console.error("Could not upload seller payment proof.", error);
    return apiError(500, "PAYMENT_PROOF_UPLOAD_FAILED", "Could not upload the payment proof.");
  }

  return apiSuccess({
    payment_proof_path: `seller-payment-proofs/${path}`,
  }, "Payment proof uploaded.", 201);
}
