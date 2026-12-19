"use client";

import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";

type SellerOption = { id: string; seller_code: string; seller_name: string; status?: string };
type Product = {
  id: string;
  product_code: string;
  product_name: string;
  seller_id: string;
  variety: string;
  status: "draft" | "published" | "archived";
  seller: SellerOption | null;
  variants: Array<{
    id: string;
    sku: string;
    colour: string;
    size: string;
    quantity: number;
    mrp: number;
    selling_price: number;
    status: string;
  }>;
  media: Array<{ media_type: string; display_order: number; signed_url: string | null }>;
  total_stock: number;
};

type ApiResult<T> = {
  success: boolean;
  message: string;
  data?: T;
};

function formatPrice(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

async function readApi<T>(response: Response): Promise<ApiResult<T>> {
  try {
    return await response.json() as ApiResult<T>;
  } catch {
    return { success: false, message: "The server returned an invalid response." };
  }
}

export default function ProductManagement() {
  const [products, setProducts] = useState<Product[]>([]);
  const [sellers, setSellers] = useState<SellerOption[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [sellerId, setSellerId] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("all");
  const [stockStatus, setStockStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");

  const loadProducts = useCallback(async (nextPage = page) => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({
      search,
      page: String(nextPage),
      status,
      stock_status: stockStatus,
    });
    if (sellerId) params.set("seller_id", sellerId);
    if (category) params.set("category", category);

    try {
      const response = await fetch(`/api/admin/products?${params}`, { cache: "no-store" });
      const result = await readApi<{ products: Product[]; total: number; page: number; categories: string[] }>(response);
      if (!response.ok || !result.success || !result.data) {
        setError(result.message || "Could not load products.");
        return;
      }
      setProducts(result.data.products);
      setTotal(result.data.total);
      setPage(result.data.page);
      setCategories(result.data.categories);
    } catch {
      setError("Could not connect to the product service. Try again.");
    } finally {
      setLoading(false);
    }
  }, [page, search, sellerId, category, status, stockStatus]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      search,
      page: "1",
      status,
      stock_status: stockStatus,
    });
    if (sellerId) params.set("seller_id", sellerId);
    if (category) params.set("category", category);

    fetch(`/api/admin/products?${params}`, { cache: "no-store" })
      .then(async (response) => {
        const result = await readApi<{ products: Product[]; total: number; page: number; categories: string[] }>(response);
        if (!active) return;
        if (!response.ok || !result.success || !result.data) {
          setError(result.message || "Could not load products.");
          return;
        }
        setProducts(result.data.products);
        setTotal(result.data.total);
        setPage(result.data.page);
        setCategories(result.data.categories);
      })
      .catch(() => {
        if (active) setError("Could not connect to the product service. Try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [search, sellerId, category, status, stockStatus]);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/sellers?include_inactive=true", { cache: "no-store" })
      .then(readApi<SellerOption[]>)
      .then((result) => {
        if (active && result.success && result.data) setSellers(result.data);
      })
      .catch(() => {
        if (active) setError("Could not load active sellers.");
      });
    return () => { active = false; };
  }, []);

  async function changeStatus(product: Product, nextStatus: "published" | "archived") {
    if (nextStatus === "archived" && !window.confirm(`Archive ${product.product_name}? It will no longer be available for new purchases.`)) {
      return;
    }
    setBusyId(product.id);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/products/${product.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const result = await readApi(response);
      if (!response.ok || !result.success) {
        setError(result.message || "Could not update product status.");
      } else {
        setMessage(`${product.product_name} is now ${nextStatus}.`);
        await loadProducts();
      }
    } catch {
      setError("Could not update product status. Try again.");
    } finally {
      setBusyId("");
    }
  }

  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-[#8b4654]">ADMIN DASHBOARD</p>
          <h1 className="mt-2 font-serif text-3xl text-[#6e263c] sm:text-4xl">Product Management</h1>
          <p className="mt-2 text-sm text-gray-600">Add, edit, publish, and manage product stock.</p>
        </div>
        <Link href="/admin/products/new" className="bg-[#6e263c] px-5 py-3 text-xs font-semibold tracking-widest text-white hover:bg-[#531b2d]">
          + ADD PRODUCT
        </Link>
      </div>

      {message && <p role="status" className="mt-6 border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-900">{message}</p>}
      {error && <p role="alert" className="mt-6 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}

      <form
        className="mt-7 grid gap-3 border border-[#eee3da] bg-white p-4 sm:grid-cols-2 lg:grid-cols-6"
        onSubmit={(event) => {
          event.preventDefault();
          void loadProducts(1);
        }}
      >
        <label className="sr-only" htmlFor="product-search">Search products</label>
        <input id="product-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search product name or ID" className="min-w-0 border border-[#e5d8cf] px-3 py-2.5 text-sm outline-none focus:border-[#6e263c] lg:col-span-2" />
        <label className="sr-only" htmlFor="product-seller-filter">Filter by seller</label>
        <select id="product-seller-filter" value={sellerId} onChange={(event) => setSellerId(event.target.value)} className="border border-[#e5d8cf] bg-white px-3 py-2.5 text-sm">
          <option value="">All sellers</option>
          {sellers.map((seller) => <option key={seller.id} value={seller.id}>{seller.seller_name}{seller.status && seller.status.toLowerCase() !== "active" ? " (Inactive)" : ""}</option>)}
        </select>
        <label className="sr-only" htmlFor="product-category-filter">Filter by category</label>
        <select id="product-category-filter" value={category} onChange={(event) => setCategory(event.target.value)} className="border border-[#e5d8cf] bg-white px-3 py-2.5 text-sm">
          <option value="">All categories</option>
          {categories.map((item) => <option key={item}>{item}</option>)}
        </select>
        <label className="sr-only" htmlFor="product-status-filter">Filter by product status</label>
        <select id="product-status-filter" value={status} onChange={(event) => setStatus(event.target.value)} className="border border-[#e5d8cf] bg-white px-3 py-2.5 text-sm">
          <option value="all">All statuses</option>
          <option value="draft">Draft</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </select>
        <label className="sr-only" htmlFor="product-stock-filter">Filter by stock status</label>
        <select id="product-stock-filter" value={stockStatus} onChange={(event) => setStockStatus(event.target.value)} className="border border-[#e5d8cf] bg-white px-3 py-2.5 text-sm">
          <option value="all">All stock</option>
          <option value="in_stock">In stock</option>
          <option value="out_of_stock">Out of stock</option>
        </select>
        <button type="submit" className="border border-[#6e263c] px-4 py-2.5 text-xs font-semibold tracking-widest text-[#6e263c]">SEARCH</button>
      </form>

      <div className="mt-5 overflow-x-auto border border-[#eee3da] bg-white">
        <table className="w-full min-w-[1100px] border-collapse text-left text-sm">
          <thead className="bg-[#fbf6f0] text-xs uppercase tracking-wide text-[#6e263c]">
            <tr>
              <th className="px-4 py-3">Image</th><th className="px-4 py-3">Product ID</th><th className="px-4 py-3">Product</th><th className="px-4 py-3">Seller</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Colours / Sizes</th><th className="px-4 py-3">MRP</th><th className="px-4 py-3">Price</th><th className="px-4 py-3">Discount</th><th className="px-4 py-3">Stock</th><th className="px-4 py-3">Status / Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => {
              const firstVariant = product.variants[0];
              const discount = firstVariant ? Math.round((1 - firstVariant.selling_price / firstVariant.mrp) * 100) : 0;
              const primaryImage = product.media.find((item) => item.media_type === "image" && item.display_order === 0) ?? product.media.find((item) => item.media_type === "image");
              return (
                <tr key={product.id} className="border-t border-[#eee3da] align-top">
                  <td className="px-4 py-3">{primaryImage?.signed_url ? <Image src={primaryImage.signed_url} alt="" width={56} height={56} unoptimized className="h-14 w-14 object-cover" /> : <span className="flex h-14 w-14 items-center justify-center bg-[#fbf6f0] text-xs text-gray-500">No image</span>}</td>
                  <td className="whitespace-nowrap px-4 py-4 font-medium text-[#6e263c]">{product.product_code}</td>
                  <td className="px-4 py-4 font-medium">{product.product_name}</td>
                  <td className="px-4 py-4">{product.seller?.seller_name ?? "—"}</td>
                  <td className="px-4 py-4">{product.variety}</td>
                  <td className="px-4 py-4">{[...new Set(product.variants.map((item) => item.colour))].join(", ")}<br /><span className="text-xs text-gray-500">{[...new Set(product.variants.map((item) => item.size))].join(", ")}</span></td>
                  <td className="whitespace-nowrap px-4 py-4">{firstVariant ? formatPrice(firstVariant.mrp) : "—"}</td>
                  <td className="whitespace-nowrap px-4 py-4">{firstVariant ? formatPrice(firstVariant.selling_price) : "—"}</td>
                  <td className="px-4 py-4">{firstVariant ? `${discount}%` : "—"}</td>
                  <td className="px-4 py-4">{product.total_stock}</td>
                  <td className="px-4 py-4">
                    <span className="capitalize">{product.status}</span>
                    <div className="mt-2 flex flex-wrap gap-3 text-xs font-semibold text-[#6e263c]">
                      <Link href={`/admin/products/${product.id}`} className="underline underline-offset-4">View</Link>
                      <Link href={`/admin/products/${product.id}/edit`} className="underline underline-offset-4">Edit</Link>
                      {product.status !== "published" && product.status !== "archived" && <button type="button" disabled={busyId === product.id} onClick={() => void changeStatus(product, "published")} className="underline underline-offset-4 disabled:opacity-50">Publish</button>}
                      {product.status !== "archived" && <button type="button" disabled={busyId === product.id} onClick={() => void changeStatus(product, "archived")} className="underline underline-offset-4 disabled:opacity-50">Archive</button>}
                    </div>
                  </td>
                </tr>
              );
            })}
            {products.length === 0 && <tr><td colSpan={11} className="px-4 py-12 text-center text-sm text-gray-600">{loading ? "Loading products…" : "No products match your filters."}</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-gray-600">
        <p>{total === 0 ? "0 products" : `Showing ${(page - 1) * pageSize + 1}–${Math.min(page * pageSize, total)} of ${total} products`}</p>
        <div className="flex items-center gap-2">
          <button type="button" disabled={page <= 1 || loading} onClick={() => void loadProducts(page - 1)} className="border border-[#e5d8cf] px-3 py-2 text-[#6e263c] disabled:opacity-40">Previous</button>
          <span>Page {page} of {pageCount}</span>
          <button type="button" disabled={page >= pageCount || loading} onClick={() => void loadProducts(page + 1)} className="border border-[#e5d8cf] px-3 py-2 text-[#6e263c] disabled:opacity-40">Next</button>
        </div>
      </div>
    </section>
  );
}
