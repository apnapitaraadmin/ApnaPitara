import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;

  let query = auth.supabase
    .from("sellers")
    .select("id,seller_code,seller_name,status")
    .order("seller_name");
  if (new URL(request.url).searchParams.get("include_inactive") !== "true") {
    query = query.ilike("status", "active");
  }
  const { data, error } = await query;

  if (error) {
    console.error("Could not load active sellers for product management.", error);
    return apiError(500, "SELLER_LOOKUP_FAILED", "Could not load active sellers.");
  }

  return apiSuccess(data ?? []);
}
