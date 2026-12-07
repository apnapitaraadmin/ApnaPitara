"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type RefundRecord = {
  id: string;
  refund_number: string;
  order_number: string;
  customer_name: string;
  final_refund_amount: number;
  refund_status: string;
  transaction_reference: string | null;
  refund_method: string;
};

type ApiResult<T> = { success: boolean; message: string; data?: T };

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

function readApi<T>(response: Response): Promise<ApiResult<T>> {
  return response.json().then((value) => value as ApiResult<T>).catch(() => ({ success: false, message: "Invalid server response." }));
}

export default function RefundManagement() {
  const [items, setItems] = useState<RefundRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/admin/refunds?page=1", { cache: "no-store" })
      .then(async (response) => {
        const result = await readApi<{ refunds: RefundRecord[] }>(response);
        if (!active) return;
        if (!response.ok || !result.success || !result.data) {
          setError(result.message || "Could not load refund records.");
          return;
        }
        setItems(result.data.refunds ?? []);
      })
      .catch(() => {
        if (active) setError("Could not connect to refund records.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-[#8b4654]">ADMIN DASHBOARD</p>
          <h1 className="mt-2 font-serif text-3xl text-[#6e263c] sm:text-4xl">Refunds</h1>
          <p className="mt-2 text-sm text-gray-600">Review approved refunds, transaction references, and completion status.</p>
        </div>
        <Link href="/admin/returns" className="border border-[#e5d8cf] px-4 py-2.5 text-sm font-medium text-[#6e263c] hover:bg-[#f9f4ef]">Return list</Link>
      </div>

      {error && <p role="alert" className="mt-5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}

      <div className="mt-8 overflow-hidden border border-[#eee3da] bg-white">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-[#f9f4ef] text-gray-700">
              <tr>
                <th className="px-4 py-3 font-medium">Refund ID</th>
                <th className="px-4 py-3 font-medium">Order</th>
                <th className="px-4 py-3 font-medium">Customer</th>
                <th className="px-4 py-3 font-medium">Amount</th>
                <th className="px-4 py-3 font-medium">Method</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-500">Loading refund records…</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-gray-500">No refund records found.</td></tr>
              ) : items.map((item) => (
                <tr key={item.id} className="border-t border-[#eee3da]">
                  <td className="px-4 py-3 font-medium text-[#6e263c]">{item.refund_number}</td>
                  <td className="px-4 py-3">{item.order_number}</td>
                  <td className="px-4 py-3">{item.customer_name}</td>
                  <td className="px-4 py-3">{currency.format(item.final_refund_amount)}</td>
                  <td className="px-4 py-3">{item.refund_method}</td>
                  <td className="px-4 py-3">
                    <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-900">{item.refund_status}</span>
                  </td>
                  <td className="px-4 py-3">
                    <Link href={`/admin/refunds/${item.id}`} className="text-[#6e263c] underline decoration-dotted underline-offset-2">View refund</Link>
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
