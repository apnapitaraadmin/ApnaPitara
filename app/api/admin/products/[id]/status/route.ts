import {
  apiError,
  apiSuccess,
  readJsonObject,
  requireAdminApi,
} from "@/lib/admin-api";

type RouteContext = { params: Promise<{ id: string }> };
const productStatuses = ["draft", "published", "archived"] as const;

export async function PATCH(request: Request, { params }: RouteContext) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return apiError(400, "VALIDATION_ERROR", "Invalid product ID.");

  const body = await readJsonObject(request);
  if (!body || typeof body.status !== "string" ||
      !productStatuses.includes(body.status as typeof productStatuses[number])) {
    return apiError(400, "VALIDATION_ERROR", "Select a valid product status.");
  }

  const { error } = await auth.supabase.rpc("admin_set_product_status", {
    p_product_id: id,
    p_status: body.status,
  });
  if (error) {
    console.error("Could not change product status.", error);
    const status = error.code === "P0002" ? 404 : error.code === "23514" ? 400 : error.code === "42501" ? 403 : 500;
    return apiError(status, status === 404 ? "NOT_FOUND" : "STATUS_UPDATE_FAILED",
      status === 400 ? "Publishing requires an active seller, at least one image, and one variant." : "Could not update product status.");
  }

  return apiSuccess({ id, status: body.status }, "Product status updated.");
}
