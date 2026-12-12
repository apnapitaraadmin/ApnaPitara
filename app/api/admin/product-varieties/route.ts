import {
  apiError,
  apiSuccess,
  requireAdminApi,
} from "@/lib/admin-api";

export async function GET() {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;

  const { data, error } = await auth.supabase
    .from("product_varieties")
    .select("variety")
    .order("variety");

  if (error) {
    console.error("Could not load product varieties.", error);
    return apiError(500, "PRODUCT_VARIETIES_FAILED", "Could not load product varieties.");
  }

  return apiSuccess((data ?? []).map(({ variety }) => variety));
}
