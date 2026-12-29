export const CUSTOMER_NAME_MAX_LENGTH = 25;
export const CUSTOMER_LOCALITY_MIN_LENGTH = 3;
export const CUSTOMER_LOCALITY_MAX_LENGTH = 100;

const customerNamePattern = /^[\p{L}\p{M} ]+$/u;
const customerNameLetterPattern = /\p{L}/u;
const customerLocalityPattern = /^[\p{L}\p{M}\p{N} ,\.\/-]+$/u;
const customerLocalityLetterOrNumberPattern = /[\p{L}\p{N}]/u;

export function sanitizeCustomerName(value: string): string {
  return value
    .replace(/[^\p{L}\p{M} ]/gu, "")
    .slice(0, CUSTOMER_NAME_MAX_LENGTH);
}

export function sanitizeCustomerLocality(value: string): string {
  return value
    .replace(/[^\p{L}\p{M}\p{N} ,\.\/-]/gu, "")
    .slice(0, CUSTOMER_LOCALITY_MAX_LENGTH);
}

export function isValidCustomerName(value: string): boolean {
  return (
    value.length <= CUSTOMER_NAME_MAX_LENGTH &&
    value.trim().length > 0 &&
    customerNamePattern.test(value) &&
    customerNameLetterPattern.test(value)
  );
}

export function isValidCustomerLocality(value: string): boolean {
  return (
    value.length <= CUSTOMER_LOCALITY_MAX_LENGTH &&
    value.trim().length >= CUSTOMER_LOCALITY_MIN_LENGTH &&
    customerLocalityPattern.test(value) &&
    customerLocalityLetterOrNumberPattern.test(value)
  );
}
