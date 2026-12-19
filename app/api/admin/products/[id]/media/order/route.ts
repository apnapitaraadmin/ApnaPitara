import {
  apiError,
  apiSuccess,
  readJsonObject,
  requireAdminApi,
} from "@/lib/admin-api";

type RouteContext = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: RouteContext) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return apiError(400, "VALIDATION_ERROR", "Invalid product ID.");

  const body = await readJsonObject(request);
  if (!body || !Array.isArray(body.media_ids) ||
      !body.media_ids.every((mediaId) => typeof mediaId === "string" && /^[0-9a-f-]{36}$/i.test(mediaId))) {
    return apiError(400, "VALIDATION_ERROR", "A valid media ID order is required.");
  }

  const { error } = await auth.supabase.rpc("admin_reorder_product_media", {
    p_product_id: id,
    p_media_ids: body.media_ids,
  });
  if (error) {
    console.error("Could not reorder product media.", error);
    return apiError(error.code === "22023" ? 400 : 500, "MEDIA_ORDER_FAILED", "Could not save product image order.");
  }

  return apiSuccess({ product_id: id, media_ids: body.media_ids }, "Media order saved.");
}
