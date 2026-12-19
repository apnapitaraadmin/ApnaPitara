import { apiError, apiSuccess, requireAdminApi } from "@/lib/admin-api";

type RouteContext = { params: Promise<{ id: string; mediaId: string }> };

export async function DELETE(_request: Request, { params }: RouteContext) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { id, mediaId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f-]{36}$/i.test(mediaId)) {
    return apiError(400, "VALIDATION_ERROR", "Invalid product or media ID.");
  }

  const { data: media, error: lookupError } = await auth.supabase
    .from("product_media")
    .select("id,storage_path,media_type")
    .eq("id", mediaId)
    .eq("product_id", id)
    .maybeSingle();
  if (lookupError) {
    console.error("Could not load product media for deletion.", lookupError);
    return apiError(500, "MEDIA_LOOKUP_FAILED", "Could not load product media.");
  }
  if (!media) return apiError(404, "NOT_FOUND", "Product media not found.");

  const { data: product, error: productError } = await auth.supabase
    .from("products")
    .select("status")
    .eq("id", id)
    .maybeSingle();
  if (productError || !product) {
    console.error("Could not verify product status before media deletion.", productError);
    return apiError(product ? 500 : 404, product ? "PRODUCT_LOOKUP_FAILED" : "NOT_FOUND",
      product ? "Could not verify the product status." : "Product not found.");
  }
  if (product.status === "published" && media.media_type === "image") {
    const { count, error: imageCountError } = await auth.supabase
      .from("product_media")
      .select("id", { count: "exact", head: true })
      .eq("product_id", id)
      .eq("media_type", "image");
    if (imageCountError) {
      console.error("Could not verify published product image count.", imageCountError);
      return apiError(500, "MEDIA_LOOKUP_FAILED", "Could not verify the product images.");
    }
    if ((count ?? 0) <= 1) {
      return apiError(409, "LAST_PUBLISHED_IMAGE", "Change the product to Draft before deleting its last image.");
    }
  }

  const { error: storageError } = await auth.supabase.storage
    .from("product-media")
    .remove([media.storage_path]);
  if (storageError) {
    console.error("Could not delete product media from storage.", storageError);
    return apiError(500, "MEDIA_DELETE_FAILED", "Could not delete the media file; its product record was retained.");
  }

  const { error: rowError } = await auth.supabase
    .from("product_media")
    .delete()
    .eq("id", mediaId)
    .eq("product_id", id);
  if (rowError) {
    console.error("Deleted product file but could not delete its metadata row.", rowError);
    return apiError(500, "MEDIA_METADATA_DELETE_FAILED", "The media file was removed, but its product record could not be cleaned up.");
  }

  return apiSuccess({ id: mediaId }, "Product media deleted.");
}
