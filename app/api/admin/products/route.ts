import {
  apiError,
  apiSuccess,
  readJsonObject,
  requireAdminApi,
} from "@/lib/admin-api";

const pageSize = 10;
const allowedStatuses = ["draft", "published", "archived"] as const;
const allowedStockStatuses = ["in_stock", "out_of_stock"] as const;

function databaseErrorResponse(error: {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
}) {
  if (error.code === "PGRST202") {
    return apiError(
      503,
      "PRODUCT_SETUP_INCOMPLETE",
      "PostgREST cannot resolve public.admin_create_product(uuid, text, text, text, jsonb). Check that the product-management migration is applied; if it is, reload the PostgREST schema cache.",
    );
  }
  if (error.code === "42883") {
    return apiError(
      503,
      "PRODUCT_SETUP_INCOMPLETE",
      "PostgreSQL reports public.admin_create_product(uuid, text, text, text, jsonb) is missing. Apply the product-management migration and its prerequisites; if the function exists, reload the PostgREST schema cache.",
    );
  }
  if (error.code === "23505") {
    return apiError(409, "PRODUCT_CONFLICT", "A product or variant with these details already exists.");
  }
  if (error.code === "42501") {
    return apiError(403, "FORBIDDEN", "Administrator access is required.");
  }
  if (error.code === "P0002") {
    return apiError(404, "NOT_FOUND", "The requested record was not found.");
  }
  if (error.code === "22023" || error.code === "23514" || error.code === "22P02") {
    return apiError(400, "VALIDATION_ERROR", "Check the product details and try again.");
  }
  const detail = error.message?.trim();
  return apiError(
    500,
    "DATABASE_ERROR",
    detail
      ? `The product request could not be completed: ${detail}`
      : "The product request could not be completed.",
  );
}

function validVariant(value: unknown): value is {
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
    (variant.id === undefined || typeof variant.id === "string") &&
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

export async function GET(request: Request) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;

  const searchParams = new URL(request.url).searchParams;
  const search = (searchParams.get("search") ?? "").trim().slice(0, 100);
  const sellerId = searchParams.get("seller_id");
  const category = searchParams.get("category");
  const status = searchParams.get("status");
  const stockStatus = searchParams.get("stock_status");
  const page = Number(searchParams.get("page") ?? "1");

  if (
    !Number.isSafeInteger(page) || page < 1 || page > 100_000 ||
    (status && status !== "all" && !allowedStatuses.includes(status as typeof allowedStatuses[number])) ||
    (stockStatus && stockStatus !== "all" && !allowedStockStatuses.includes(stockStatus as typeof allowedStockStatuses[number]))
  ) {
    return apiError(400, "VALIDATION_ERROR", "Invalid product listing filters.");
  }
  if ((sellerId && !/^[0-9a-f-]{36}$/i.test(sellerId)) ||
      (category && category.length > 80)) {
    return apiError(400, "VALIDATION_ERROR", "Invalid product listing filters.");
  }

  let stockProductIds: string[] | null = null;
  if (stockStatus && stockStatus !== "all") {
    const { data: matchingVariants, error: variantFilterError } = await auth.supabase
      .from("product_variants")
      .select("product_id")
      .eq("status", stockStatus);

    if (variantFilterError) {
      console.error("Could not filter products by stock status.", variantFilterError);
      return apiError(500, "PRODUCT_LIST_FAILED", "Could not load products.");
    }

    stockProductIds = [...new Set((matchingVariants ?? []).map((variant) => variant.product_id))];
    if (stockProductIds.length === 0) {
      return apiSuccess({ products: [], total: 0, page, pageSize });
    }
  }

  let query = auth.supabase
    .from("products")
    .select("id,product_code,seller_id,product_name,variety,description,status,created_at,updated_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * pageSize, page * pageSize - 1);

  if (search) {
    const safeSearch = search.replace(/[%_,()]/g, " ").trim();
    query = query.or(`product_name.ilike.%${safeSearch}%,product_code.ilike.%${safeSearch}%`);
  }
  if (sellerId) query = query.eq("seller_id", sellerId);
  if (category) query = query.eq("variety", category);
  if (status && status !== "all") query = query.eq("status", status);
  if (stockProductIds) query = query.in("id", stockProductIds);

  const { data: products, error, count } = await query;
  if (error) {
    console.error("Could not load admin products.", error);
    return apiError(500, "PRODUCT_LIST_FAILED", "Could not load products.");
  }
  const { data: categoryRows, error: categoryError } = await auth.supabase
    .from("product_varieties")
    .select("variety")
    .order("variety")
    .limit(1000);
  if (categoryError) {
    console.error("Could not load product categories.", categoryError);
    return apiError(500, "CATEGORY_LIST_FAILED", "Could not load product categories.");
  }
  const categories = [...new Set((categoryRows ?? []).map((row) => row.variety))];
  if (!products?.length) {
    return apiSuccess({ products: [], total: count ?? 0, page, pageSize, categories });
  }

  const productIds = products.map((product) => product.id);
  const sellerIds = [...new Set(products.map((product) => product.seller_id))];
  const [sellersResult, variantsResult, mediaResult] = await Promise.all([
    auth.supabase.from("sellers").select("id,seller_code,seller_name").in("id", sellerIds),
    auth.supabase.from("product_variants").select("id,product_id,sku,colour,size,quantity,mrp,selling_price,status").in("product_id", productIds).order("created_at"),
    auth.supabase.from("product_media").select("id,product_id,variant_id,media_type,storage_path,display_order").in("product_id", productIds).order("display_order"),
  ]);
  if (sellersResult.error || variantsResult.error || mediaResult.error) {
    console.error("Could not load related admin product data.", {
      sellers: sellersResult.error,
      variants: variantsResult.error,
      media: mediaResult.error,
    });
    return apiError(500, "PRODUCT_LIST_FAILED", "Could not load products.");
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

  const productsWithDetails = products.map((product) => {
    const productMedia = media
      .map((item, index) => ({ ...item, signed_url: signedResult.data?.[index]?.signedUrl ?? null }))
      .filter((item) => item.product_id === product.id);
    return {
      ...product,
      seller: sellersResult.data?.find((seller) => seller.id === product.seller_id) ?? null,
      variants: (variantsResult.data ?? []).filter((variant) => variant.product_id === product.id),
      media: productMedia,
      total_stock: (variantsResult.data ?? [])
        .filter((variant) => variant.product_id === product.id)
        .reduce((total, variant) => total + variant.quantity, 0),
    };
  });

  return apiSuccess({ products: productsWithDetails, total: count ?? 0, page, pageSize, categories });
}

export async function POST(request: Request) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;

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
    !Array.isArray(body.variants) ||
    body.variants.length < 1 ||
    body.variants.length > 100 ||
    !body.variants.every(validVariant)
  ) {
    return apiError(400, "VALIDATION_ERROR", "Check the required product fields and variants.");
  }

  const combinations = body.variants.map((variant) =>
    `${variant.colour.trim().toLowerCase()}\0${(variant.size ?? "").trim().toLowerCase()}`,
  );
  if (new Set(combinations).size !== combinations.length) {
    return apiError(400, "DUPLICATE_VARIANT", "Each colour and size combination must be unique.");
  }

  const { data, error } = await auth.supabase.rpc("admin_create_product", {
    p_seller_id: body.seller_id,
    p_product_name: body.product_name.trim(),
    p_variety: body.variety.trim(),
    p_description: typeof body.description === "string" ? body.description.trim() : null,
    p_variants: body.variants,
  });

  if (error) {
    console.error("Could not create product.", error);
    return databaseErrorResponse(error);
  }

  return apiSuccess({ id: data }, "Product created successfully.", 201);
}
