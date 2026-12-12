import {
  apiError,
  apiSuccess,
  readJsonObject,
  requireAdminApi,
} from "@/lib/admin-api";

type RouteContext = { params: Promise<{ id: string }> };
const productStatuses = ["draft", "published", "archived"] as const;

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function mapDatabaseError(error: { code?: string }) {
  if (error.code === "P0002") return apiError(404, "NOT_FOUND", "Product or variant not found.");
  if (error.code === "23505") return apiError(409, "PRODUCT_CONFLICT", "A product or variant with these details already exists.");
  if (error.code === "42501") return apiError(403, "FORBIDDEN", "Administrator access is required.");
  if (["22023", "23514", "22P02"].includes(error.code ?? "")) {
    return apiError(400, "VALIDATION_ERROR", "Check the product details and try again.");
  }
  return apiError(500, "PRODUCT_REQUEST_FAILED", "The product request could not be completed.");
}

function isVariant(value: unknown): value is {
  id?: string;
  colour: string;
  size?: string | null;
  quantity: number;
  mrp: number;
  selling_price: number;
  remarks?: string;
} {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const variant = value as Record<string, unknown>;
  return (
    (variant.id === undefined || (typeof variant.id === "string" && isUuid(variant.id))) &&
    typeof variant.colour === "string" &&
    variant.colour.trim().length > 0 &&
    variant.colour.trim().length <= 60 &&
    (variant.size === undefined || variant.size === null ||
      (typeof variant.size === "string" && variant.size.trim().length <= 40)) &&
    Number.isSafeInteger(variant.quantity) &&
    (variant.quantity as number) >= 1 &&
    (variant.quantity as number) <= 999 &&
    typeof variant.mrp === "number" &&
    Number.isInteger(variant.mrp) &&
    variant.mrp >= 100 &&
    variant.mrp <= 50_000 &&
    typeof variant.selling_price === "number" &&
    Number.isInteger(variant.selling_price) &&
    variant.selling_price >= 100 &&
    variant.selling_price <= 50_000 &&
    variant.selling_price <= variant.mrp &&
    (variant.remarks === undefined ||
      (typeof variant.remarks === "string" && variant.remarks.length <= 500))
  );
}

export async function GET(_request: Request, { params }: RouteContext) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { id } = await params;
  if (!isUuid(id)) return apiError(400, "VALIDATION_ERROR", "Invalid product ID.");

  const { data: product, error: productError } = await auth.supabase
    .from("products")
    .select("id,product_code,seller_id,product_name,variety,description,status,created_at,updated_at")
    .eq("id", id)
    .maybeSingle();
  if (productError) {
    console.error("Could not load product details.", productError);
    return apiError(500, "PRODUCT_LOAD_FAILED", "Could not load product.");
  }
  if (!product) return apiError(404, "NOT_FOUND", "Product not found.");

  const [sellerResult, variantsResult, mediaResult] = await Promise.all([
    auth.supabase.from("sellers").select("id,seller_code,seller_name,status").eq("id", product.seller_id).maybeSingle(),
    auth.supabase.from("product_variants").select("id,sku,colour,size,quantity,mrp,selling_price,status,created_at,updated_at").eq("product_id", id).order("created_at"),
    auth.supabase.from("product_media").select("id,variant_id,media_type,storage_path,display_order,created_at").eq("product_id", id).order("display_order"),
  ]);
  if (sellerResult.error || variantsResult.error || mediaResult.error) {
    console.error("Could not load product relations.", {
      seller: sellerResult.error,
      variants: variantsResult.error,
      media: mediaResult.error,
    });
    return apiError(500, "PRODUCT_LOAD_FAILED", "Could not load product details.");
  }

  const variantIds = (variantsResult.data ?? []).map((variant) => variant.id);
  const movementResult = variantIds.length
    ? await auth.supabase
        .from("stock_movements")
        .select("id,variant_id,movement_type,quantity_change,previous_quantity,new_quantity,remarks,created_at")
        .in("variant_id", variantIds)
        .order("created_at", { ascending: false })
        .limit(200)
    : { data: [], error: null };
  const { data: movements, error: movementError } = movementResult;
  if (movementError) {
    console.error("Could not load stock movement history.", movementError);
    return apiError(500, "STOCK_HISTORY_FAILED", "Could not load stock history.");
  }

  const media = mediaResult.data ?? [];
  const signedResult = media.length
    ? await auth.supabase.storage.from("product-media").createSignedUrls(
        media.map((item) => item.storage_path),
        3600,
      )
    : { data: [], error: null };
  if (signedResult.error) {
    console.error("Could not sign product media URLs.", signedResult.error);
    return apiError(500, "MEDIA_URL_FAILED", "Could not load product images.");
  }

  return apiSuccess({
    ...product,
    seller: sellerResult.data,
    variants: variantsResult.data ?? [],
    media: media.map((item, index) => ({
      ...item,
      signed_url: signedResult.data?.[index]?.signedUrl ?? null,
    })),
    stock_movements: movements ?? [],
  });
}

export async function PUT(request: Request, { params }: RouteContext) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { id } = await params;
  if (!isUuid(id)) return apiError(400, "VALIDATION_ERROR", "Invalid product ID.");
  const body = await readJsonObject(request);
  if (!body) return apiError(400, "VALIDATION_ERROR", "A JSON product body is required.");

  if (
    typeof body.seller_id !== "string" ||
    typeof body.product_name !== "string" ||
    body.product_name.trim().length < 2 ||
    body.product_name.trim().length > 160 ||
    typeof body.variety !== "string" ||
    body.variety.trim().length < 1 ||
    body.variety.trim().length > 80 ||
    (body.description !== undefined && body.description !== null && typeof body.description !== "string") ||
    (typeof body.description === "string" && body.description.length > 5000) ||
    typeof body.status !== "string" ||
    !productStatuses.includes(body.status as typeof productStatuses[number]) ||
    !Array.isArray(body.variants) ||
    body.variants.length < 1 ||
    body.variants.length > 100 ||
    !body.variants.every(isVariant)
  ) {
    return apiError(400, "VALIDATION_ERROR", "Check the required product fields and variants.");
  }

  const combinations = body.variants.map((variant) =>
    `${variant.colour.trim().toLowerCase()}\0${(variant.size ?? "").trim().toLowerCase()}`,
  );
  if (new Set(combinations).size !== combinations.length) {
    return apiError(400, "DUPLICATE_VARIANT", "Each colour and size combination must be unique.");
  }

  const { data, error } = await auth.supabase.rpc("admin_update_product", {
    p_product_id: id,
    p_seller_id: body.seller_id,
    p_product_name: body.product_name.trim(),
    p_variety: body.variety.trim(),
    p_description: typeof body.description === "string" ? body.description.trim() : null,
    p_status: body.status,
    p_variants: body.variants,
  });
  if (error) {
    console.error("Could not update product.", error);
    return mapDatabaseError(error);
  }

  return apiSuccess({ id: data }, "Product updated successfully.");
}
