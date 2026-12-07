import { apiError } from "@/lib/admin-api";

export const sellerPaymentModes = [
  "upi",
  "bank_transfer",
  "neft",
  "imps",
  "cash",
  "other",
] as const;

export type SellerPaymentMode = (typeof sellerPaymentModes)[number];

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isUuid(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  );
}

export function isMoney(value: unknown): value is number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) {
    return false;
  }
  const text = String(value);
  return /^\d{1,12}(?:\.\d{1,2})?$/.test(text);
}

export function isDateOnly(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function validateText(
  value: unknown,
  minLength: number,
  maxLength: number,
  required: boolean,
): value is string | null {
  if (value === undefined || value === null) return !required;
  return (
    typeof value === "string" &&
    value.trim().length <= maxLength &&
    (value.trim().length >= minLength || (!required && value.trim().length === 0))
  );
}

export function rpcErrorResponse(
  error: { code?: string; message?: string },
  operation: string,
) {
  if (error.code === "23505") {
    return apiError(
      409,
      "DUPLICATE_FINANCIAL_RECORD",
      "A conflicting financial record already exists. Reload the details before retrying.",
    );
  }
  if (error.code === "42501") {
    return apiError(403, "FORBIDDEN", "Administrator access is required.");
  }
  if (error.code === "P0002") {
    return apiError(404, "NOT_FOUND", "The requested financial record was not found.");
  }
  if (error.code === "22023" || error.code === "22P02") {
    return apiError(400, "VALIDATION_ERROR", error.message ?? "Invalid financial details.");
  }
  if (error.code === "23514") {
    return apiError(409, "FINANCIAL_RULE_VIOLATION", error.message ?? "The financial operation is not allowed.");
  }
  console.error(`${operation} failed.`, error);
  return apiError(500, "SELLER_PAYMENT_REQUEST_FAILED", "Could not complete the seller payment request.");
}

export function parsePage(value: string | null, defaultValue = 1) {
  const page = value === null ? defaultValue : Number(value);
  return Number.isSafeInteger(page) && page >= 1 && page <= 100_000 ? page : null;
}

export function readProofPath(value: unknown, sellerId: string, key: string) {
  if (value === undefined || value === null || value === "") return null;
  if (
    typeof value !== "string" ||
    value.length > 500 ||
    !value.startsWith(`seller-payment-proofs/${sellerId}/${key}/`) ||
    value.includes("..") ||
    value.split("/").length !== 4
  ) {
    return undefined;
  }
  return value;
}
