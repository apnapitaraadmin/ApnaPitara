import {
  apiError,
  apiSuccess,
  readJsonObject,
  requireAdminApi,
} from "@/lib/admin-api";

type RouteContext = { params: Promise<{ id: string; variantId: string }> };

export async function PATCH(request: Request, { params }: RouteContext) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { id, variantId } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f-]{36}$/i.test(variantId)) {
    return apiError(400, "VALIDATION_ERROR", "Invalid product or variant ID.");
  }

  const body = await readJsonObject(request);
  if (!body || !Number.isSafeInteger(body.new_quantity) ||
      (body.new_quantity as number) < 0 ||
      (body.new_quantity as number) > 999 ||
      (body.remarks !== undefined && typeof body.remarks !== "string") ||
      (typeof body.remarks === "string" && body.remarks.length > 500)) {
    return apiError(400, "VALIDATION_ERROR", "Enter a stock quantity from 0 to 999 and remarks up to 500 characters.");
  }

  const { error } = await auth.supabase.rpc("admin_update_variant_stock", {
    p_product_id: id,
    p_variant_id: variantId,
    p_new_quantity: body.new_quantity,
    p_remarks: typeof body.remarks === "string" ? body.remarks : null,
  });
  if (error) {
    console.error("Could not update variant stock.", error);
    const status = error.code === "P0002" ? 404 : error.code === "22023" ? 400 : error.code === "42501" ? 403 : 500;
    return apiError(status, status === 404 ? "NOT_FOUND" : "STOCK_UPDATE_FAILED",
      status === 404 ? "Product variant not found." : status === 400 ? "Invalid stock quantity or remarks." : "Could not update stock.");
  }

  return apiSuccess({ product_id: id, variant_id: variantId, quantity: body.new_quantity }, "Stock updated successfully.");
}
