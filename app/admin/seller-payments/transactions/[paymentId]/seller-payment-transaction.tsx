"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

type PaymentData = {
  payment: {
    id: string;
    seller_id: string;
    payment_reference: string;
    payment_amount: number;
    payment_date: string;
    payment_mode: string;
    transaction_reference: string | null;
    payment_proof_path: string | null;
    payment_status: string;
    remarks: string | null;
    recorded_by: string;
    created_at: string;
    reversed_at: string | null;
    reversed_by: string | null;
    reversal_reason: string | null;
  };
  seller: { id: string; seller_code: string; seller_name: string } | null;
  allocations: { allocated_amount: number; payable: { order_id: string; order_number: string; total_payable: number; outstanding_amount: number; settlement_status: string } | null }[];
  activity: { description: string; created_at: string; actor_id: string }[];
  proof_url: string | null;
};
type ApiResult<T> = { success: boolean; message: string; data?: T };
const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

async function readApi<T>(response: Response): Promise<ApiResult<T>> {
  try { return await response.json() as ApiResult<T>; }
  catch { return { success: false, message: "The server returned an invalid response." }; }
}

async function fetchPayment(paymentId: string) {
  const response = await fetch(`/api/admin/seller-payments/transactions/${paymentId}`, { cache: "no-store" });
  const result = await readApi<PaymentData>(response);
  if (!response.ok || !result.success || !result.data) {
    return { ok: false as const, error: result.message || "Could not load payment details." };
  }
  return { ok: true as const, data: result.data };
}

export default function SellerPaymentTransaction({ paymentId }: { paymentId: string }) {
  const [data, setData] = useState<PaymentData | null>(null);
  const [error, setError] = useState("");
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function load() {
    try {
      const result = await fetchPayment(paymentId);
      if (!result.ok) setError(result.error);
      else setData(result.data);
    } catch {
      setError("Could not connect to payment details.");
    }
  }
  useEffect(() => {
    let active = true;
    fetchPayment(paymentId)
      .then((result) => {
        if (!active) return;
        if (!result.ok) setError(result.error);
        else setData(result.data);
      })
      .catch(() => { if (active) setError("Could not connect to payment details."); });
    return () => { active = false; };
  }, [paymentId]);

  async function reverse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/admin/seller-payments/transactions/${paymentId}/reverse`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason, reference }),
      });
      const result = await readApi(response);
      if (!response.ok || !result.success) {
        setError(result.message || "Could not reverse seller payment.");
      } else {
        setNotice("Payment reversed. The reversal and allocations are retained in the audit history.");
        setReason("");
        setReference("");
        await load();
      }
    } catch {
      setError("Could not connect to payment reversal.");
    } finally {
      setBusy(false);
    }
  }

  if (!data) return <section><Link href="/admin/seller-payments/transactions" className="text-sm text-[#6e263c] underline">← Payment history</Link><p role={error ? "alert" : "status"} className={`mt-5 border px-4 py-3 text-sm ${error ? "border-red-200 bg-red-50 text-red-800" : "border-[#eee3da] bg-white text-gray-600"}`}>{error || "Loading payment details…"}</p></section>;

  const payment = data.payment;
  return (
    <section>
      <Link href="/admin/seller-payments/transactions" className="text-sm font-medium text-[#6e263c] underline underline-offset-4">← Payment history</Link>
      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
        <div><p className="text-xs font-semibold tracking-[0.2em] text-[#8b4654]">PAYMENT TRANSACTION</p><h1 className="mt-2 font-serif text-3xl text-[#6e263c] sm:text-4xl">{payment.payment_reference}</h1><p className="mt-2 text-sm text-gray-600">{data.seller?.seller_name ?? "Seller unavailable"} · {data.seller?.seller_code ?? ""}</p></div>
        <span className={`px-3 py-1.5 text-sm capitalize ${payment.payment_status === "recorded" ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800"}`}>{payment.payment_status}</span>
      </div>
      {error && <p role="alert" className="mt-5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="mt-5 border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{notice}</p>}
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[
          ["Amount", currency.format(Number(payment.payment_amount))],
          ["Payment date", payment.payment_date],
          ["Mode", payment.payment_mode.replaceAll("_", " ")],
          ["Transaction reference", payment.transaction_reference ?? "—"],
          ["Recorded at", new Date(payment.created_at).toLocaleString("en-IN")],
          ["Recorded by", payment.recorded_by],
        ].map(([label, value]) => <article key={label} className="border border-[#eee3da] bg-white p-4"><p className="text-xs text-gray-500">{label}</p><p className="mt-2 break-all text-sm font-medium text-[#30251f]">{value}</p></article>)}
      </div>
      {payment.remarks && <p className="mt-4 border border-[#eee3da] bg-white p-4 text-sm"><strong>Remarks:</strong> {payment.remarks}</p>}
      {payment.reversal_reason && <p className="mt-4 border border-red-200 bg-red-50 p-4 text-sm text-red-900"><strong>Reversal reason:</strong> {payment.reversal_reason} · {payment.reversed_at ? new Date(payment.reversed_at).toLocaleString("en-IN") : ""}</p>}
      {data.proof_url && <a href={data.proof_url} target="_blank" rel="noreferrer" className="mt-4 inline-block text-sm font-medium text-[#6e263c] underline underline-offset-4">Open payment proof (expires shortly)</a>}

      <h2 className="mt-8 font-serif text-2xl text-[#6e263c]">Order allocations</h2>
      <div className="mt-3 overflow-x-auto border border-[#eee3da] bg-white">
        <table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-[#fbf6f0] text-xs text-[#6e263c]"><tr>{["Order", "Allocated", "Payable", "Current outstanding", "Status"].map((item) => <th key={item} className="px-4 py-3">{item}</th>)}</tr></thead><tbody>{data.allocations.map((allocation, index) => <tr key={`${allocation.payable?.order_id ?? index}`} className="border-t border-[#eee3da]"><td className="px-4 py-3">{allocation.payable?.order_number ?? "Order unavailable"}</td><td className="px-4 py-3">{currency.format(Number(allocation.allocated_amount))}</td><td className="px-4 py-3">{allocation.payable ? currency.format(Number(allocation.payable.total_payable)) : "—"}</td><td className="px-4 py-3">{allocation.payable ? currency.format(Number(allocation.payable.outstanding_amount)) : "—"}</td><td className="px-4 py-3 capitalize">{allocation.payable?.settlement_status.replaceAll("_", " ") ?? "—"}</td></tr>)}</tbody></table>
      </div>

      {payment.payment_status === "recorded" && (
        <form onSubmit={reverse} className="mt-8 border border-red-200 bg-white p-5">
          <h2 className="font-serif text-2xl text-red-900">Reverse payment</h2>
          <p className="mt-1 text-sm text-gray-600">Reversal preserves the original payment and creates an audit record. It restores each allocation to outstanding balance.</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium">Reason<input required minLength={1} maxLength={1000} value={reason} onChange={(event) => setReason(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
            <label className="text-xs font-medium">Reversal reference (optional)<input maxLength={200} value={reference} onChange={(event) => setReference(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
            <div className="sm:col-span-2"><button type="submit" disabled={busy} className="border border-red-700 px-5 py-2.5 text-xs font-semibold tracking-widest text-red-800 disabled:opacity-40">{busy ? "REVERSING…" : "REVERSE PAYMENT"}</button></div>
          </div>
        </form>
      )}
      <h2 className="mt-8 font-serif text-2xl text-[#6e263c]">Audit history</h2>
      <ol className="mt-3 space-y-3 border-l border-[#e5d8cf] pl-4">{data.activity.map((item, index) => <li key={`${item.created_at}-${index}`} className="text-sm"><p>{item.description}</p><p className="mt-1 text-xs text-gray-500">{new Date(item.created_at).toLocaleString("en-IN")} · Actor {item.actor_id}</p></li>)}</ol>
    </section>
  );
}
