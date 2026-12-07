import { randomUUID } from "node:crypto";
import {
  apiError,
  apiSuccess,
  requireAdminApi,
} from "@/lib/admin-api";

type RouteContext = { params: Promise<{ id: string }> };
const maxImageBytes = 8 * 1024 * 1024;
const maxVideoBytes = 50 * 1024 * 1024;
const imageExtensions = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function matchesFileSignature(type: string, bytes: Uint8Array) {
  if (type === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === "image/png") return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  if (type === "image/webp") {
    return String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...bytes.slice(8, 12)) === "WEBP";
  }
  if (type === "video/mp4") return String.fromCharCode(...bytes.slice(4, 8)) === "ftyp";
  return false;
}

export async function POST(request: Request, { params }: RouteContext) {
  const auth = await requireAdminApi();
  if ("response" in auth) return auth.response;
  const { id } = await params;
  if (!isUuid(id)) return apiError(400, "VALIDATION_ERROR", "Invalid product ID.");
  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > maxVideoBytes + 1024 * 1024) {
    return apiError(413, "FILE_TOO_LARGE", "The media upload exceeds the 50 MB limit.");
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return apiError(400, "VALIDATION_ERROR", "A multipart media upload is required.");
  }
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return apiError(400, "VALIDATION_ERROR", "Choose a media file to upload.");
  }

  const mediaType = file.type.startsWith("image/") ? "image" : file.type === "video/mp4" ? "video" : null;
  if (!mediaType) {
    return apiError(400, "INVALID_FILE_TYPE", "Upload a JPG, PNG, WebP image or MP4 video.");
  }
  if ((mediaType === "image" && file.size > maxImageBytes) ||
      (mediaType === "video" && file.size > maxVideoBytes)) {
    return apiError(400, "FILE_TOO_LARGE", mediaType === "image"
      ? "Images must be 8 MB or smaller."
      : "Videos must be 50 MB or smaller.");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!matchesFileSignature(file.type, bytes)) {
    return apiError(400, "INVALID_FILE_CONTENT", "The file content does not match its file type.");
  }

  const { data: product, error: productError } = await auth.supabase
    .from("products")
    .select("id,product_code,seller_id")
    .eq("id", id)
    .maybeSingle();
  if (productError) {
    console.error("Could not verify product for media upload.", productError);
    return apiError(500, "PRODUCT_LOOKUP_FAILED", "Could not verify the product.");
  }
  if (!product) return apiError(404, "NOT_FOUND", "Product not found.");

  const { data: seller, error: sellerError } = await auth.supabase
    .from("sellers")
    .select("seller_code")
    .eq("id", product.seller_id)
    .maybeSingle();
  if (sellerError || !seller) {
    console.error("Could not verify seller for media upload.", sellerError);
    return apiError(500, "SELLER_LOOKUP_FAILED", "Could not verify the product seller.");
  }

  const { data: existingMedia, error: mediaReadError } = await auth.supabase
    .from("product_media")
    .select("media_type,display_order")
    .eq("product_id", id);
  if (mediaReadError) {
    console.error("Could not check existing product media.", mediaReadError);
    return apiError(500, "MEDIA_LOOKUP_FAILED", "Could not check existing product media.");
  }
  const media = existingMedia ?? [];
  if (mediaType === "image" && media.filter((item) => item.media_type === "image").length >= 10) {
    return apiError(400, "IMAGE_LIMIT_REACHED", "A product can have up to 10 images.");
  }
  if (mediaType === "video" && media.some((item) => item.media_type === "video")) {
    return apiError(409, "VIDEO_ALREADY_EXISTS", "A product can have only one video.");
  }

  const variantId = formData.get("variant_id");
  if (variantId !== null && (typeof variantId !== "string" || !isUuid(variantId))) {
    return apiError(400, "VALIDATION_ERROR", "Invalid variant ID.");
  }
  if (typeof variantId === "string") {
    const { data: variant, error: variantError } = await auth.supabase
      .from("product_variants")
      .select("id")
      .eq("id", variantId)
      .eq("product_id", id)
      .maybeSingle();
    if (variantError || !variant) {
      return apiError(400, "VALIDATION_ERROR", "The selected variant does not belong to this product.");
    }
  }

  const extension = file.type === "video/mp4"
    ? "mp4"
    : imageExtensions[file.type as keyof typeof imageExtensions];
  const storagePath = `${seller.seller_code}/${product.product_code}/${randomUUID()}.${extension}`;
  const { error: uploadError } = await auth.supabase.storage
    .from("product-media")
    .upload(storagePath, bytes, {
      contentType: file.type,
      upsert: false,
    });
  if (uploadError) {
    console.error("Could not upload product media.", uploadError);
    return apiError(500, "MEDIA_UPLOAD_FAILED", "Could not upload the media file. Check the product-media bucket setup.");
  }

  const { data: mediaRows, error: insertError } = await auth.supabase.rpc(
    "admin_add_product_media",
    {
      p_product_id: id,
      p_variant_id: typeof variantId === "string" ? variantId : null,
      p_media_type: mediaType,
      p_storage_path: storagePath,
    },
  );
  const mediaRecord = Array.isArray(mediaRows) ? mediaRows[0] : null;

  if (insertError || !mediaRecord) {
    const { error: cleanupError } = await auth.supabase.storage
      .from("product-media")
      .remove([storagePath]);
    console.error("Could not save product media metadata.", {
      insertError,
      cleanupError,
    });
    const responseStatus = insertError?.code === "23505" ? 409
      : insertError?.code === "P0002" ? 404
        : insertError?.code === "23514" || insertError?.code === "22023" ? 400
          : 500;
    return apiError(
      responseStatus,
      responseStatus === 409 ? "MEDIA_CONFLICT" : responseStatus === 404 ? "NOT_FOUND" : "MEDIA_METADATA_FAILED",
      responseStatus === 409 ? "A product can have only one video."
        : responseStatus === 404 ? "Product not found."
          : responseStatus === 400 ? "The media limit or variant selection is invalid."
            : "The upload could not be registered with the product.",
    );
  }

  const { data: signedUrl, error: signedError } = await auth.supabase.storage
    .from("product-media")
    .createSignedUrl(storagePath, 3600);
  if (signedError) {
    console.error("Could not sign uploaded product media.", signedError);
    return apiSuccess(
      { ...mediaRecord, signed_url: null },
      "Media uploaded successfully, but its preview URL could not be created.",
      201,
    );
  }

  return apiSuccess(
    { ...mediaRecord, signed_url: signedUrl.signedUrl },
    "Product media uploaded.",
    201,
  );
}
