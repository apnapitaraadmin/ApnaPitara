"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type ReturnRequest = {
  id: string;
  return_number: string;
  order_number: string;
  customer_name: string;
  customer_mobile: string;
  product_name: string;
  sku_snapshot: string;
  requested_quantity: number;
  return_reason: string;
  return_status: string;
  refund_status: string;
  refund_amount: number;
  requested_at: string;
  seller_name: string;
};

type ApiResult<T> = { success: boolean; message: string; data?: T };

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

const returnStatusLabels: Record<string, string> = {
  pending_review: "Pending review",
  approved: "Approved",
  rejected: "Rejected",
  pickup_pending: "Pickup pending",
  pickup_scheduled: "Pickup scheduled",
  picked_up: "Picked up",
  in_transit: "In transit",
  delivered_to_seller: "Delivered to seller",
  inspection_pending: "Inspection pending",
  inspection_completed: "Inspection completed",
  refund_pending: "Refund pending",
  refund_completed: "Refund completed",
};

function readApi<T>(response: Response): Promise<ApiResult<T>> {
  return response.json().then((value) => value as ApiResult<T>).catch(() => ({ success: false, message: "Invalid server response." }));
}

function getStatusClass(status: string) {
  if (["approved", "inspection_completed", "refund_completed"].includes(status)) return "bg-green-50 text-green-800";
  if (["rejected", "failed"].includes(status)) return "bg-red-50 text-red-800";
  if (["pickup_pending", "pickup_scheduled", "in_transit"].includes(status)) return "bg-amber-50 text-amber-900";
  return "bg-sky-50 text-sky-800";
}

export default function ReturnManagement() {
  const [items, setItems] = useState<ReturnRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/admin/returns?page=1", { cache: "no-store" })
      .then(async (response) => {
        const result = await readApi<{ returnRequests: ReturnRequest[]; total: number }>(response);
        if (!active) return;
        if (!response.ok || !result.success || !result.data) {
          setError(result.message || "Could not load return requests.");
          return;
        }
        setItems(result.data.returnRequests ?? []);
        setTotal(result.data.total ?? 0);
      })
      .catch(() => {
        if (active) setError("Could not connect to return requests.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  const cards = [
    ["Total return requests", String(total || items.length)],
    ["Pending review", String(items.filter((item) => item.return_status === "pending_review").length)],
    ["Approved returns", String(items.filter((item) => item.return_status === "approved").length)],
    ["Refund pending", String(items.filter((item) => item.refund_status === "pending_approval").length)],
    ["Refund completed", String(items.filter((item) => item.refund_status === "completed").length)],
    ["Rejected returns", String(items.filter((item) => item.return_status === "rejected").length)],
  ];

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-[#8b4654]">ADMIN DASHBOARD</p>
          <h1 className="mt-2 font-serif text-3xl text-[#6e263c] sm:text-4xl">Returns &amp; Refunds</h1>
          <p className="mt-2 max-w-3xl text-sm text-gray-600">Track return requests, seller coordination, and refund execution from a single admin flow.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/refunds" className="border border-[#e5d8cf] px-4 py-2.5 text-sm font-medium text-[#6e263c] hover:bg-[#f9f4ef]">Refund list</Link>
        </div>
      </div>

      {error && <p role="alert" className="mt-5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(([label, value]) => (
          <article key={label} className="border border-[#eee3da] bg-white p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-gray-500">{label}</p>
            <p className="mt-3 font-serif text-2xl text-[#6e263c]">{value}</p>
          </article>
        ))}
      </div>

      <div className="mt-8 overflow-hidden border border-[#eee3da] bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-[#f9f4ef] text-gray-700">
              <tr>
                <th className="px-4 py-3 font-medium">Return ID</th>
                <th className="px-4 py-3 font-medium">Order</th>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Product</th>
                <th className="px-4 py-3 font-medium">Reason</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Refund</th>
                <th className="px-4 py-3 font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-500">Loading return requests…</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={8} className="px-4 py-8 text-center text-gray-500">No return requests found.</td></tr>
              ) : items.map((item) => (
                <tr key={item.id} className="border-t border-[#eee3da] align-top">
                  <td className="px-4 py-3 font-medium text-[#6e263c]">{item.return_number}</td>
                  <td className="px-4 py-3">{item.order_number}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{item.customer_name}</div>
                    <div className="text-xs text-gray-500">{item.customer_mobile}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{item.product_name}</div>
                    <div className="text-xs text-gray-500">{item.sku_snapshot}</div>
                  </td>
                  <td className="px-4 py-3">{item.return_reason}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${getStatusClass(item.return_status)}`}>
                      {returnStatusLabels[item.return_status] ?? item.return_status}
                    </span>
                  </td>
                  <td className="px-4 py-3">{currency.format(item.refund_amount || 0)}</td>
                  <td className="px-4 py-3">
                    <Link href={`/admin/returns/${item.id}`} className="text-[#6e263c] underline decoration-dotted underline-offset-2">View details</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
