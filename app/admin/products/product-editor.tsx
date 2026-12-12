"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";

type Seller = { id: string; seller_code: string; seller_name: string; status?: string };
type Variant = {
  id?: string;
  sku?: string;
  colour: string;
  size: string;
  quantity: number;
  mrp: number;
  selling_price: number;
  status?: string;
  remarks?: string;
};
type Media = {
  id: string;
  media_type: "image" | "video";
  display_order: number;
  signed_url: string | null;
  storage_path: string;
};
type Movement = {
  id: string;
  movement_type: string;
  quantity_change: number;
  previous_quantity: number;
  new_quantity: number;
  remarks: string | null;
  created_at: string;
};
type ProductDetails = {
  id: string;
  product_code: string;
  seller_id: string;
  product_name: string;
  variety: string;
  description: string | null;
  status: "draft" | "published" | "archived";
  seller: Seller | null;
  variants: Variant[];
  media: Media[];
  stock_movements: Movement[];
};
type ApiResult<T> = {
  success: boolean;
  message: string;
  data?: T;
};

const emptyVariant = (): Variant => ({
  colour: "",
  size: "",
  quantity: 1,
  mrp: 100,
  selling_price: 100,
});

async function parseResponse<T>(response: Response): Promise<ApiResult<T>> {
  try {
    return await response.json() as ApiResult<T>;
  } catch {
    return { success: false, message: "The server returned an invalid response." };
  }
}

function uploadFile(
  productId: string,
  file: File,
  progress: (value: number) => void,
): Promise<ApiResult<Media>> {
  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    request.open("POST", `/api/admin/products/${productId}/media`);
    request.withCredentials = true;
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) progress(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () => {
      try {
        resolve(JSON.parse(request.responseText) as ApiResult<Media>);
      } catch {
        resolve({ success: false, message: "The server returned an invalid response." });
      }
    };
    request.onerror = () => resolve({ success: false, message: "Media upload failed. Check your connection." });
    const formData = new FormData();
    formData.append("file", file);
    request.send(formData);
  });
}

export default function ProductEditor({ productId }: { productId?: string }) {
  const router = useRouter();
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [productVarieties, setProductVarieties] = useState<string[]>([]);
  const [selectedSellerId, setSelectedSellerId] = useState("");
  const [productName, setProductName] = useState("");
  const [variety, setVariety] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<ProductDetails["status"]>("draft");
  const [variants, setVariants] = useState<Variant[]>([emptyVariant()]);
  const [media, setMedia] = useState<Media[]>([]);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [productCode, setProductCode] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({});

  const selectedSeller = sellers.find((seller) => seller.id === selectedSellerId);
  const hasLegacyVariety = Boolean(productId && variety && !productVarieties.includes(variety));
  const previewUrls = useMemo(
    () => imageFiles.map((file) => ({ file, url: URL.createObjectURL(file) })),
    [imageFiles],
  );

  useEffect(() => {
    return () => previewUrls.forEach(({ url }) => URL.revokeObjectURL(url));
  }, [previewUrls]);

  useEffect(() => {
    let active = true;
    async function loadForm() {
      try {
        const [sellerResponse, varietiesResponse, productResponse] = await Promise.all([
          fetch("/api/admin/sellers", { cache: "no-store" }),
          fetch("/api/admin/product-varieties", { cache: "no-store" }),
          productId
            ? fetch(`/api/admin/products/${productId}`, { cache: "no-store" })
            : Promise.resolve(null),
        ]);
        const sellerResult = await parseResponse<Seller[]>(sellerResponse);
        const varietiesResult = await parseResponse<string[]>(varietiesResponse);
        if (!sellerResponse.ok || !sellerResult.success || !sellerResult.data) {
          throw new Error(sellerResult.message || "Could not load active sellers.");
        }
        if (!varietiesResponse.ok || !varietiesResult.success || !varietiesResult.data) {
          throw new Error(varietiesResult.message || "Could not load product varieties.");
        }
        if (!active) return;
        setSellers(sellerResult.data);
        setProductVarieties(varietiesResult.data);

        if (productResponse) {
          const productResult = await parseResponse<ProductDetails>(productResponse);
          if (!productResponse.ok || !productResult.success || !productResult.data) {
            throw new Error(productResult.message || "Could not load the product.");
          }
          const product = productResult.data;
          const currentSeller = product.seller;
          if (currentSeller && currentSeller.status?.toLowerCase() !== "active") {
            setSellers((current) => [...current, currentSeller]);
          }
          setSelectedSellerId(product.seller_id);
          setProductName(product.product_name);
          setVariety(product.variety);
          setDescription(product.description ?? "");
          setStatus(product.status);
          setVariants(product.variants.length
            ? product.variants.map((variant) => ({ ...variant, size: variant.size ?? "" }))
            : [emptyVariant()]);
          setMedia(product.media);
          setMovements(product.stock_movements);
          setProductCode(product.product_code);
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load the product form.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadForm();
    return () => { active = false; };
  }, [productId]);

  function updateVariant(index: number, patch: Partial<Variant>) {
    setVariants((current) => current.map((variant, itemIndex) =>
      itemIndex === index ? { ...variant, ...patch } : variant,
    ));
  }

  function updateIntegerVariantField(
    index: number,
    field: "quantity" | "mrp" | "selling_price",
    rawValue: string,
  ) {
    const maxLength = field === "quantity" ? 3 : 5;
    const maxValue = field === "quantity" ? 999 : 50_000;
    if (!/^\d*$/.test(rawValue) || rawValue.length > maxLength) {
      if (field === "quantity") updateVariant(index, { quantity: 0 });
      else if (field === "mrp") updateVariant(index, { mrp: 0 });
      else updateVariant(index, { selling_price: 0 });
      setError("Enter whole numbers only; decimal values are not accepted.");
      return;
    }

    const value = rawValue === "" ? 0 : Number(rawValue);
    if (value > maxValue || (field === "quantity" && value === 0)) {
      if (field === "quantity") updateVariant(index, { quantity: 0 });
      else if (field === "mrp") updateVariant(index, { mrp: 0 });
      else updateVariant(index, { selling_price: 0 });
      setError(field === "quantity"
        ? "Quantity must be from 1 to 999."
        : "Price must not exceed ₹50,000.");
      return;
    }

    if (field === "quantity") updateVariant(index, { quantity: value });
    else if (field === "mrp") updateVariant(index, { mrp: value });
    else updateVariant(index, { selling_price: value });
  }

  async function removeMedia(item: Media) {
    if (!productId) return;
    setError("");
    if (
      status === "published" &&
      item.media_type === "image" &&
      media.filter((entry) => entry.media_type === "image").length === 1
    ) {
      setError("A published product must keep at least one image. Save the product as Draft before deleting its last image.");
      return;
    }
    try {
      const response = await fetch(`/api/admin/products/${productId}/media/${item.id}`, { method: "DELETE" });
      const result = await parseResponse(response);
      if (!response.ok || !result.success) {
        setError(result.message || "Could not remove media.");
        return;
      }
      setMedia((current) => current.filter((entry) => entry.id !== item.id));
      setMessage("Media removed.");
    } catch {
      setError("Could not remove media. Try again.");
    }
  }

  function moveMedia(index: number, direction: -1 | 1) {
    setMedia((current) => {
      const next = [...current];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next.map((item, order) => ({ ...item, display_order: order }));
    });
  }

  async function uploadSelectedMedia(id: string) {
    const files = [...imageFiles, ...(videoFile ? [videoFile] : [])];
    const uploaded: Media[] = [];
    for (const [index, file] of files.entries()) {
      const key = `${file.name}-${index}`;
      const result = await uploadFile(id, file, (progress) => {
        setUploadProgress((current) => ({ ...current, [key]: progress }));
      });
      if (!result.success || !result.data) {
        throw new Error(result.message || `Could not upload ${file.name}.`);
      }
      uploaded.push(result.data);
    }
    setMedia((current) => [...current, ...uploaded].map((item, index) => ({ ...item, display_order: index })));
    setImageFiles([]);
    setVideoFile(null);
    return uploaded;
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!selectedSellerId) {
      setError("Select an active seller.");
      return;
    }
    if (variants.some((variant) =>
      !Number.isInteger(variant.quantity) || variant.quantity < 1 || variant.quantity > 999
    )) {
      setError("Quantity must be a whole number from 1 to 999.");
      return;
    }
    if (variants.some((variant) =>
      !Number.isInteger(variant.mrp) || variant.mrp < 100 || variant.mrp > 50_000 ||
      !Number.isInteger(variant.selling_price) || variant.selling_price < 100 ||
      variant.selling_price > 50_000 || variant.selling_price > variant.mrp
    )) {
      setError("MRP and selling price must be whole numbers from ₹100 to ₹50,000, and selling price cannot exceed MRP.");
      return;
    }
    if (new Set(variants.map((variant) => `${variant.colour.trim().toLowerCase()}\0${variant.size.trim().toLowerCase()}`)).size !== variants.length) {
      setError("Each colour and size combination must be unique.");
      return;
    }
    if (status === "published" && media.filter((item) => item.media_type === "image").length + imageFiles.length === 0) {
      setError("Add at least one product image before publishing.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        seller_id: selectedSellerId,
        product_name: productName,
        variety,
        description,
        status: status === "published" && !media.some((item) => item.media_type === "image")
          ? "draft"
          : status,
        variants: variants.map(({ id, colour, size, quantity, mrp, selling_price, remarks }) => ({
          ...(id ? { id } : {}),
          colour,
          size,
          quantity: Number(quantity),
          mrp: Number(mrp),
          selling_price: Number(selling_price),
          ...(remarks ? { remarks } : {}),
        })),
      };
      const response = await fetch(
        productId ? `/api/admin/products/${productId}` : "/api/admin/products",
        {
          method: productId ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const result = await parseResponse<{ id: string }>(response);
      if (!response.ok || !result.success || !result.data) {
        throw new Error(result.message || "Could not save product.");
      }

      const savedId = result.data.id;
      const uploaded = await uploadSelectedMedia(savedId);
      if (productId && media.length + uploaded.length > 0) {
        const orderResponse = await fetch(`/api/admin/products/${savedId}/media/order`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ media_ids: [...media, ...uploaded].map((item) => item.id) }),
        });
        const orderResult = await parseResponse(orderResponse);
        if (!orderResponse.ok || !orderResult.success) {
          throw new Error(orderResult.message || "Product saved, but image order could not be saved.");
        }
      }
      if (status !== "draft" && (!productId || status === "published")) {
        const publishResponse = await fetch(`/api/admin/products/${savedId}/status`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        });
        const publishResult = await parseResponse(publishResponse);
        if (!publishResponse.ok || !publishResult.success) {
          throw new Error(publishResult.message || "Product saved as draft, but its status could not be changed.");
        }
      }
      router.push("/admin/products");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save product.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p role="status" className="py-16 text-center text-sm text-gray-600">Loading product…</p>;

  return (
    <section>
      <Link href="/admin/products" className="text-sm font-medium text-[#6e263c] underline underline-offset-4">← Back to products</Link>
      <div className="mt-4">
        <p className="text-xs font-semibold tracking-[0.2em] text-[#8b4654]">ADMIN DASHBOARD</p>
        <h1 className="mt-2 font-serif text-3xl text-[#6e263c]">{productId ? "Edit product" : "Add product"}</h1>
        {productCode && <p className="mt-2 text-sm text-gray-600">Product ID: <span className="font-semibold text-[#6e263c]">{productCode}</span></p>}
      </div>
      {message && <p role="status" className="mt-5 border border-green-200 bg-green-50 p-3 text-sm text-green-900">{message}</p>}
      {error && <p role="alert" className="mt-5 border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      <form onSubmit={saveProduct} className="mt-6 space-y-7">
        <section className="space-y-4 border border-[#eee3da] bg-white p-4 sm:p-6">
          <h2 className="font-serif text-xl text-[#6e263c]">Product information</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">Product name <span className="text-red-700">*</span>
              <input required minLength={2} maxLength={160} value={productName} onChange={(event) => setProductName(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 font-normal outline-none focus:border-[#6e263c]" />
            </label>
            <label className="text-sm font-medium">Seller <span className="text-red-700">*</span>
              <select required value={selectedSellerId} onChange={(event) => setSelectedSellerId(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 font-normal">
                <option value="">Select an active seller</option>
                {sellers.map((seller) => <option key={seller.id} value={seller.id}>{seller.seller_name} ({seller.seller_code})</option>)}
              </select>
            </label>
            <label className="text-sm font-medium">Seller code
              <input readOnly value={selectedSeller?.seller_code ?? ""} className="mt-1 w-full border border-[#e5d8cf] bg-[#f9f4ef] px-3 py-2.5 font-normal text-gray-600" />
            </label>
            <label className="text-sm font-medium">Variety / Category <span className="text-red-700">*</span>
              <select required value={variety} onChange={(event) => setVariety(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 font-normal outline-none focus:border-[#6e263c]">
                <option value="">Select a variety</option>
                {hasLegacyVariety && <option value={variety}>{variety} (existing product)</option>}
                {productVarieties.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium sm:col-span-2">Description
              <textarea maxLength={5000} rows={4} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 font-normal outline-none focus:border-[#6e263c]" />
            </label>
            <label className="text-sm font-medium">Product status
              <select value={status} onChange={(event) => setStatus(event.target.value as ProductDetails["status"])} className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 font-normal">
                <option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option>
              </select>
            </label>
          </div>
        </section>

        <section className="space-y-4 border border-[#eee3da] bg-white p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="font-serif text-xl text-[#6e263c]">Colour, size, price and stock</h2><p className="mt-1 text-xs text-gray-500">SKUs are generated by the database. Existing variants are retained to preserve their history.</p></div>
            <button type="button" onClick={() => setVariants((current) => [...current, emptyVariant()])} className="border border-[#6e263c] px-4 py-2 text-xs font-semibold tracking-widest text-[#6e263c]">+ ADD VARIANT</button>
          </div>
          <div className="space-y-4">
            {variants.map((variant, index) => {
              const discount = variant.mrp > 0 ? Math.max(0, Math.round((1 - variant.selling_price / variant.mrp) * 100)) : 0;
              return (
                <fieldset key={variant.id ?? `new-${index}`} className="grid gap-3 border border-[#eee3da] bg-[#fffdf9] p-4 sm:grid-cols-2 lg:grid-cols-6">
                  <legend className="px-1 text-xs font-semibold text-[#6e263c]">Variant {index + 1}{variant.sku ? ` · ${variant.sku}` : ""}</legend>
                  <label className="text-xs font-medium">Colour<input required maxLength={60} value={variant.colour} onChange={(event) => updateVariant(index, { colour: event.target.value })} className="mt-1 w-full border border-[#e5d8cf] px-2.5 py-2 text-sm font-normal" /></label>
                  <label className="text-xs font-medium">Size<input maxLength={40} value={variant.size} onChange={(event) => updateVariant(index, { size: event.target.value })} className="mt-1 w-full border border-[#e5d8cf] px-2.5 py-2 text-sm font-normal" /></label>
                  <label className="text-xs font-medium">Quantity (1-999)<input required type="text" inputMode="numeric" pattern="[0-9]{1,3}" maxLength={3} value={variant.quantity ? String(variant.quantity) : ""} onChange={(event) => updateIntegerVariantField(index, "quantity", event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-2.5 py-2 text-sm font-normal" /></label>
                  <label className="text-xs font-medium">MRP (₹100-₹50,000)<input required type="text" inputMode="numeric" pattern="[0-9]{1,5}" maxLength={5} value={variant.mrp ? String(variant.mrp) : ""} onChange={(event) => updateIntegerVariantField(index, "mrp", event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-2.5 py-2 text-sm font-normal" /></label>
                  <label className="text-xs font-medium">Selling price (₹100-₹50,000)<input required type="text" inputMode="numeric" pattern="[0-9]{1,5}" maxLength={5} value={variant.selling_price ? String(variant.selling_price) : ""} onChange={(event) => updateIntegerVariantField(index, "selling_price", event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-2.5 py-2 text-sm font-normal" /></label>
                  <p className="text-xs text-gray-600">Discount: {discount}% · Stock: {variant.quantity > 0 ? "In stock" : "Out of stock"}</p>
                  {variant.id && <label className="text-xs font-medium sm:col-span-2 lg:col-span-3">Stock update remarks (optional)<input maxLength={500} value={variant.remarks ?? ""} onChange={(event) => updateVariant(index, { remarks: event.target.value })} placeholder="e.g. Additional stock received" className="mt-1 w-full border border-[#e5d8cf] px-2.5 py-2 text-sm font-normal" /></label>}
                  {!variant.id && variants.length > 1 && <button type="button" onClick={() => setVariants((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="justify-self-start text-xs font-semibold text-red-700 underline underline-offset-4">Remove unsaved variant</button>}
                </fieldset>
              );
            })}
          </div>
        </section>

        <section className="space-y-4 border border-[#eee3da] bg-white p-4 sm:p-6">
          <h2 className="font-serif text-xl text-[#6e263c]">Product images and video</h2>
          <p className="text-xs text-gray-600">Images: JPG, PNG, WebP up to 8 MB each (maximum 10). Optional MP4 video up to 50 MB. Files are stored in the private product-media bucket.</p>
          <label className="block text-sm font-medium">Add images
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => {
              const selected = Array.from(event.target.files ?? []);
              const remaining = Math.max(0, 10 - media.filter((item) => item.media_type === "image").length - imageFiles.length);
              setImageFiles((current) => [...current, ...selected.slice(0, remaining)]);
              event.target.value = "";
            }} className="mt-2 block w-full text-sm file:mr-3 file:border-0 file:bg-[#f9f4ef] file:px-3 file:py-2 file:text-[#6e263c]" />
          </label>
          <label className="block text-sm font-medium">Add video (optional)
            <input type="file" accept="video/mp4" onChange={(event) => setVideoFile(event.target.files?.[0] ?? null)} className="mt-2 block w-full text-sm file:mr-3 file:border-0 file:bg-[#f9f4ef] file:px-3 file:py-2 file:text-[#6e263c]" />
          </label>
          {media.length > 0 && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {media.map((item, index) => (
              <div key={item.id} className="border border-[#eee3da] p-2">
                {item.media_type === "image" ? <Image src={item.signed_url ?? ""} alt="" width={320} height={128} unoptimized className="h-32 w-full object-cover" /> : <video src={item.signed_url ?? ""} controls className="h-32 w-full object-contain" />}
                <p className="mt-2 text-xs text-gray-600">{index === 0 && item.media_type === "image" ? "Primary image" : `${item.media_type} · order ${index + 1}`}</p>
                <div className="mt-2 flex gap-3 text-xs">
                  <button type="button" disabled={index === 0} onClick={() => moveMedia(index, -1)} className="text-[#6e263c] underline disabled:opacity-40">Move up / make primary</button>
                  <button type="button" disabled={index === media.length - 1} onClick={() => moveMedia(index, 1)} className="text-[#6e263c] underline disabled:opacity-40">Move down</button>
                  <button type="button" onClick={() => void removeMedia(item)} className="text-red-700 underline">Delete</button>
                </div>
              </div>
            ))}
          </div>}
          {previewUrls.length > 0 && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {previewUrls.map(({ file, url }) => <div key={`${file.name}-${file.lastModified}`} className="border border-[#eee3da] p-2"><Image src={url} alt={`Preview ${file.name}`} width={320} height={128} unoptimized className="h-32 w-full object-cover" /><p className="mt-2 truncate text-xs text-gray-600">{file.name}</p></div>)}
          </div>}
          {videoFile && <p className="text-xs text-gray-600">Video selected: {videoFile.name}</p>}
          {Object.entries(uploadProgress).map(([name, progress]) => <p key={name} role="status" className="text-xs text-gray-600">Uploading {name}: {progress}%</p>)}
        </section>

        {movements.length > 0 && <section className="border border-[#eee3da] bg-white p-4 sm:p-6">
          <h2 className="font-serif text-xl text-[#6e263c]">Recent stock movements</h2>
          <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[620px] text-left text-xs"><thead className="bg-[#fbf6f0] text-[#6e263c]"><tr><th className="p-2">Date</th><th className="p-2">Type</th><th className="p-2">Previous</th><th className="p-2">Change</th><th className="p-2">New stock</th><th className="p-2">Remarks</th></tr></thead><tbody>{movements.map((item) => <tr key={item.id} className="border-t border-[#eee3da]"><td className="p-2">{new Date(item.created_at).toLocaleString("en-IN")}</td><td className="p-2">{item.movement_type}</td><td className="p-2">{item.previous_quantity}</td><td className="p-2">{item.quantity_change > 0 ? "+" : ""}{item.quantity_change}</td><td className="p-2">{item.new_quantity}</td><td className="p-2">{item.remarks ?? "—"}</td></tr>)}</tbody></table></div>
        </section>}

        <div className="flex flex-wrap justify-end gap-3 border-t border-[#eee3da] pt-5">
          <Link href="/admin/products" className="border border-[#e5d8cf] px-5 py-3 text-xs font-semibold tracking-widest text-[#6e263c]">CANCEL</Link>
          <button type="submit" disabled={saving} className="bg-[#6e263c] px-5 py-3 text-xs font-semibold tracking-widest text-white hover:bg-[#531b2d] disabled:cursor-wait disabled:opacity-60">{saving ? "SAVING…" : productId ? "SAVE CHANGES" : "SAVE PRODUCT"}</button>
        </div>
      </form>
    </section>
  );
}
