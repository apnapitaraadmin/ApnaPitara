import { createSupabaseServerClient } from "@/lib/supabase/server";

const responseHeaders = { "Cache-Control": "no-store" };
const signedUrlExpiresInSeconds = 60 * 60;

type ProductRow = {
  id: string;
  product_name: string;
  variety: string;
};

type VariantRow = {
  product_id: string;
  colour: string;
  quantity: number;
  mrp: number;
  selling_price: number;
};

type MediaRow = {
  product_id: string;
  storage_path: string;
  display_order: number;
};

function errorResponse(message: string, status = 500) {
  return Response.json(
    { error: message },
    { status, headers: responseHeaders },
  );
}

export async function GET() {
  const supabase = await createSupabaseServerClient();
  const [productsResult, varietiesResult] = await Promise.all([
    supabase
      .from("products")
      .select("id,product_name,variety")
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("product_varieties").select("variety").order("variety"),
  ]);

  if (productsResult.error || varietiesResult.error) {
    console.error("Could not load storefront products or varieties.", {
      products: productsResult.error,
      varieties: varietiesResult.error,
    });
    return errorResponse("Published products could not be loaded.");
  }

  const products = (productsResult.data ?? []) as ProductRow[];
  const varieties = (varietiesResult.data ?? []).map(({ variety }) => variety);
  if (products.length === 0) {
    return Response.json(
      { products: [], varieties, imageWarning: false },
      { headers: responseHeaders },
    );
  }

  const productIds = products.map((product) => product.id);
  const [variantsResult, mediaResult] = await Promise.all([
    supabase
      .from("product_variants")
      .select("product_id,colour,quantity,mrp,selling_price")
      .in("product_id", productIds),
    supabase
      .from("product_media")
      .select("product_id,storage_path,display_order")
      .in("product_id", productIds)
      .eq("media_type", "image")
      .order("display_order", { ascending: true }),
  ]);

  if (variantsResult.error || mediaResult.error) {
    console.error("Could not load storefront product details.", {
      variants: variantsResult.error,
      media: mediaResult.error,
    });
    return errorResponse("Published product details could not be loaded.");
  }

  const variants = (variantsResult.data ?? []) as VariantRow[];
  const media = (mediaResult.data ?? []) as MediaRow[];
  const variantsByProduct = new Map<string, VariantRow[]>();
  const mediaByProduct = new Map<string, MediaRow[]>();

  for (const variant of variants) {
    const productVariants = variantsByProduct.get(variant.product_id) ?? [];
    productVariants.push(variant);
    variantsByProduct.set(variant.product_id, productVariants);
  }

  for (const item of media) {
    const productMedia = mediaByProduct.get(item.product_id) ?? [];
    productMedia.push(item);
    mediaByProduct.set(item.product_id, productMedia);
  }

  const productsWithoutVariants = products
    .filter((product) => !variantsByProduct.has(product.id))
    .map((product) => product.id);
  if (productsWithoutVariants.length > 0) {
    console.error("Published products are missing variants.", productsWithoutVariants);
    return errorResponse("Some published products are missing variants.");
  }

  const signedUrlByPath = new Map<string, string>();
  let imageWarning = false;
  if (media.length > 0) {
    const { data: signedUrls, error: signedUrlError } = await supabase.storage
      .from("product-media")
      .createSignedUrls(
        media.map((item) => item.storage_path),
        signedUrlExpiresInSeconds,
      );

    if (signedUrlError) {
      console.error("Could not sign published product images.", signedUrlError);
      imageWarning = true;
    } else {
      const failedSignedUrls = (signedUrls ?? [])
        .filter((signedUrl) => !signedUrl.path || !signedUrl.signedUrl || signedUrl.error)
        .map((signedUrl) => ({
          path: signedUrl.path,
          error: signedUrl.error ?? "No signed URL was returned.",
        }));

      if (failedSignedUrls.length > 0) {
        console.error(
          "Could not sign one or more published product images.",
          failedSignedUrls,
        );
        imageWarning = true;
      }

      for (const signedUrl of signedUrls ?? []) {
        if (signedUrl.path && signedUrl.signedUrl) {
          signedUrlByPath.set(signedUrl.path, signedUrl.signedUrl);
        }
      }
    }
  }

  const storefrontProducts = products.map((product) => {
    const productVariants = variantsByProduct.get(product.id) ?? [];
    const pricedVariants = [...productVariants].sort(
      (first, second) => first.selling_price - second.selling_price,
    );
    const displayVariant =
      pricedVariants.find((variant) => variant.quantity > 0) ??
      pricedVariants[0];
    const images = (mediaByProduct.get(product.id) ?? [])
      .map((item) => signedUrlByPath.get(item.storage_path))
      .filter((url): url is string => typeof url === "string");

    if (!images.length) imageWarning = true;

    return {
      name: product.product_name,
      price: displayVariant.selling_price,
      oldPrice: displayVariant.mrp,
      category: product.variety,
      color: "#f7eadf",
      image: images[0] ?? "",
      images,
      inStock: productVariants.some((variant) => variant.quantity > 0),
    };
  });

  return Response.json(
    { products: storefrontProducts, varieties, imageWarning },
    { headers: responseHeaders },
  );
}
