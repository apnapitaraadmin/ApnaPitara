"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Report = {
  settlements: {
    total_seller_payable: number;
    total_paid: number;
    pending_settlement: number;
    partially_paid_amount: number;
    partially_paid_sellers: number;
    fully_settled: number;
    seller_count: number;
  };
  expenses: {
    total_expenses: number;
    shipping_expenses: number;
    packaging_expenses: number;
    other_expenses: number;
    expense_count: number;
  };
  profit: { status: string; amount: number | null; reason: string };
};
type ApiResult<T> = { success: boolean; message: string; data?: T };
const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

async function readApi<T>(response: Response): Promise<ApiResult<T>> {
  try { return await response.json() as ApiResult<T>; }
  catch { return { success: false, message: "The server returned an invalid response." }; }
}

export default function SellerPaymentReports() {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    fetch("/api/admin/seller-payments/reports", { cache: "no-store" })
      .then(readApi<Report>)
      .then((result) => {
        if (!active) return;
        if (!result.success || !result.data) setError(result.message || "Could not load financial reports.");
        else setReport(result.data);
      })
      .catch(() => { if (active) setError("Could not connect to financial reports."); });
    return () => { active = false; };
  }, []);
  return (
    <section>
      <Link href="/admin/seller-payments" className="text-sm font-medium text-[#6e263c] underline underline-offset-4">← Seller payments</Link>
      <h1 className="mt-4 font-serif text-3xl text-[#6e263c] sm:text-4xl">Settlement &amp; profit reports</h1>
      <p className="mt-2 text-sm text-gray-600">Totals are calculated from recorded settlement and expense entries.</p>
      {error && <p role="alert" className="mt-5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {!report ? <p role="status" className="mt-6 text-sm text-gray-600">Loading financial reports…</p> : (
        <>
          <h2 className="mt-7 font-serif text-2xl text-[#6e263c]">Seller settlements</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["Total seller payable", report.settlements.total_seller_payable],
              ["Paid", report.settlements.total_paid],
              ["Outstanding", report.settlements.pending_settlement],
              ["Partially paid", report.settlements.partially_paid_amount],
              ["Fully settled", report.settlements.fully_settled],
            ].map(([label, amount]) => <article key={String(label)} className="border border-[#eee3da] bg-white p-4"><p className="text-xs text-gray-500">{label}</p><p className="mt-2 font-serif text-2xl text-[#6e263c]">{currency.format(Number(amount))}</p></article>)}
          </div>
          <h2 className="mt-8 font-serif text-2xl text-[#6e263c]">Recorded expenses</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Total expenses", report.expenses.total_expenses],
              ["Shipping", report.expenses.shipping_expenses],
              ["Packaging", report.expenses.packaging_expenses],
              ["Other", report.expenses.other_expenses],
            ].map(([label, amount]) => <article key={String(label)} className="border border-[#eee3da] bg-white p-4"><p className="text-xs text-gray-500">{label}</p><p className="mt-2 font-serif text-2xl text-[#6e263c]">{currency.format(Number(amount))}</p></article>)}
          </div>
          <p className="mt-3 text-sm text-gray-500">{report.expenses.expense_count} expense record(s).</p>
          <h2 className="mt-8 font-serif text-2xl text-[#6e263c]">Actual profit</h2>
          <div className="mt-3 border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-950">
            <p className="font-semibold">Not calculated: verified revenue and expense attribution is incomplete.</p>
            <p className="mt-2">{report.profit.reason}</p>
            <p className="mt-2">These reports do not treat the full customer order total as Apna Pitara revenue and do not infer missing seller prices or discounts.</p>
          </div>
        </>
      )}
    </section>
  );
}
