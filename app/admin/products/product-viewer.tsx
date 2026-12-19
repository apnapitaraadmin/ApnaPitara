"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

type Product = {
  id: string;
  product_code: string;
  product_name: string;
  variety: string;
  description: string | null;
  status: string;
  seller: { seller_code: string; seller_name: string; status: string } | null;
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
  media: Array<{ id: string; media_type: string; display_order: number; signed_url: string | null }>;
  stock_movements: Array<{
    id: string;
    movement_type: string;
    quantity_change: number;
    previous_quantity: number;
    new_quantity: number;
    remarks: string | null;
    created_at: string;
  }>;
};

function price(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);
}

export default function ProductViewer({ productId }: { productId: string }) {
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/admin/products/${productId}`, { cache: "no-store" })
      .then(async (response) => {
        const result = await response.json() as { success: boolean; message: string; data?: Product };
        if (!response.ok || !result.success || !result.data) {
          throw new Error(result.message || "Could not load product details.");
        }
        if (active) setProduct(result.data);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load product details.");
      });
    return () => { active = false; };
  }, [productId]);

  if (error) return <p role="alert" className="border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>;
  if (!product) return <p role="status" className="py-16 text-center text-sm text-gray-600">Loading product details…</p>;

  return (
    <section>
      <Link href="/admin/products" className="text-sm font-medium text-[#6e263c] underline underline-offset-4">← Back to products</Link>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-[#8b4654]">{product.product_code}</p>
          <h1 className="mt-2 font-serif text-3xl text-[#6e263c]">{product.product_name}</h1>
          <p className="mt-2 text-sm text-gray-600">{product.seller?.seller_name ?? "Seller unavailable"} · {product.variety} · <span className="capitalize">{product.status}</span></p>
        </div>
        <Link href={`/admin/products/${product.id}/edit`} className="bg-[#6e263c] px-5 py-3 text-xs font-semibold tracking-widest text-white">EDIT PRODUCT</Link>
      </div>
      {product.description && <p className="mt-5 max-w-3xl whitespace-pre-wrap text-sm leading-6 text-gray-700">{product.description}</p>}

      <section className="mt-7 border border-[#eee3da] bg-white p-4 sm:p-6">
        <h2 className="font-serif text-xl text-[#6e263c]">Images and video</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {product.media.map((item) => item.media_type === "image" ? (
            <div key={item.id} className="relative aspect-[3/4] bg-[#fbf6f0]">
              {item.signed_url && <Image src={item.signed_url} alt={`${product.product_name} image`} fill unoptimized className="object-cover" />}
            </div>
          ) : (
            <video key={item.id} src={item.signed_url ?? ""} controls className="aspect-[3/4] w-full bg-black object-contain" />
          ))}
          {product.media.length === 0 && <p className="text-sm text-gray-500">No media uploaded.</p>}
        </div>
      </section>

      <section className="mt-6 border border-[#eee3da] bg-white p-4 sm:p-6">
        <h2 className="font-serif text-xl text-[#6e263c]">Variants, prices and stock</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="bg-[#fbf6f0] text-xs uppercase text-[#6e263c]"><tr><th className="p-3">SKU</th><th className="p-3">Colour / Size</th><th className="p-3">MRP</th><th className="p-3">Selling price</th><th className="p-3">Discount</th><th className="p-3">Quantity</th><th className="p-3">Stock status</th></tr></thead>
            <tbody>{product.variants.map((variant) => <tr key={variant.id} className="border-t border-[#eee3da]"><td className="p-3 font-medium text-[#6e263c]">{variant.sku}</td><td className="p-3">{variant.colour} / {variant.size}</td><td className="p-3">{price(variant.mrp)}</td><td className="p-3">{price(variant.selling_price)}</td><td className="p-3">{Math.round((1 - variant.selling_price / variant.mrp) * 100)}%</td><td className="p-3">{variant.quantity}</td><td className="p-3 capitalize">{variant.status.replaceAll("_", " ")}</td></tr>)}</tbody>
          </table>
        </div>
      </section>

      <section className="mt-6 border border-[#eee3da] bg-white p-4 sm:p-6">
        <h2 className="font-serif text-xl text-[#6e263c]">Stock movement history</h2>
        {product.stock_movements.length === 0 ? <p className="mt-3 text-sm text-gray-500">No stock movements recorded.</p> : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead className="bg-[#fbf6f0] text-xs uppercase text-[#6e263c]"><tr><th className="p-3">Date</th><th className="p-3">Movement</th><th className="p-3">Previous</th><th className="p-3">Change</th><th className="p-3">New</th><th className="p-3">Remarks</th></tr></thead>
              <tbody>{product.stock_movements.map((item) => <tr key={item.id} className="border-t border-[#eee3da]"><td className="p-3">{new Date(item.created_at).toLocaleString("en-IN")}</td><td className="p-3">{item.movement_type}</td><td className="p-3">{item.previous_quantity}</td><td className="p-3">{item.quantity_change > 0 ? "+" : ""}{item.quantity_change}</td><td className="p-3">{item.new_quantity}</td><td className="p-3">{item.remarks ?? "—"}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </section>
    </section>
  );
}
