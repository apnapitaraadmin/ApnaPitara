import { apiError, requireAdminApi } from "@/lib/admin-api";

export async function GET() {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  return apiError(501, "SHIPPING_SCHEMA_REQUIRED", "Shipping endpoints are unavailable until a shipment database schema and migration are provided.");
}

export async function PATCH() {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  return apiError(501, "SHIPPING_SCHEMA_REQUIRED", "Shipping endpoints are unavailable until a shipment database schema and migration are provided.");
}
