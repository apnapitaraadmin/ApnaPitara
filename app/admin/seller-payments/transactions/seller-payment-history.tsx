"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";

type Payment = {
  id: string;
  seller_id: string;
  payment_reference: string;
  payment_amount: number;
  payment_date: string;
  payment_mode: string;
  transaction_reference: string | null;
  payment_status: string;
  seller: { id: string; seller_code: string; seller_name: string } | null;
};
type ApiResult<T> = { success: boolean; message: string; data?: T };

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

async function readApi<T>(response: Response): Promise<ApiResult<T>> {
  try { return await response.json() as ApiResult<T>; }
  catch { return { success: false, message: "The server returned an invalid response." }; }
}

async function fetchHistory(page: number, filters: { status: string; from: string; to: string }) {
  const params = new URLSearchParams({ page: String(page), status: filters.status });
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  const response = await fetch(`/api/admin/seller-payments/transactions?${params}`, { cache: "no-store" });
  const result = await readApi<{ payments: Payment[]; total: number; page: number }>(response);
  if (!response.ok || !result.success || !result.data) {
    return { ok: false as const, error: result.message || "Could not load payment history." };
  }
  return { ok: true as const, data: result.data };
}

export default function SellerPaymentHistory() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [status, setStatus] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [filters, setFilters] = useState({ status: "all", from: "", to: "" });
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const pageSize = 25;

  const load = useCallback(async (nextPage: number, current: typeof filters) => {
    setLoading(true);
    setError("");
    try {
      const result = await fetchHistory(nextPage, current);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setPayments(result.data.payments);
      setTotal(result.data.total);
      setPage(result.data.page);
    } catch {
      setError("Could not connect to seller payment history.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchHistory(1, filters)
      .then((result) => {
        if (!active) return;
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setPayments(result.data.payments);
        setTotal(result.data.total);
        setPage(result.data.page);
      })
      .catch(() => { if (active) setError("Could not connect to seller payment history."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [filters]);
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setFilters({ status, from, to });
  }

  return (
    <section>
      <Link href="/admin/seller-payments" className="text-sm font-medium text-[#6e263c] underline underline-offset-4">← Seller payments</Link>
      <h1 className="mt-4 font-serif text-3xl text-[#6e263c] sm:text-4xl">Seller payment history</h1>
      <p className="mt-2 text-sm text-gray-600">Recorded and reversed payment transactions with payment references and associated sellers.</p>
      {error && <p role="alert" className="mt-5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      <form onSubmit={apply} className="mt-6 grid gap-3 border border-[#eee3da] bg-white p-4 sm:grid-cols-4">
        <label className="text-xs font-medium">Payment status<select value={status} onChange={(event) => setStatus(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 text-sm"><option value="all">All</option><option value="recorded">Recorded</option><option value="reversed">Reversed</option></select></label>
        <label className="text-xs font-medium">From date<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
        <label className="text-xs font-medium">To date<input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
        <button type="submit" className="self-end bg-[#6e263c] px-4 py-2.5 text-xs font-semibold tracking-widest text-white">APPLY</button>
      </form>
      <div className="mt-5 overflow-x-auto border border-[#eee3da] bg-white">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="bg-[#fbf6f0] text-xs font-semibold text-[#6e263c]"><tr>{["Payment ID", "Seller", "Date", "Amount", "Mode", "Reference", "Status", "Details"].map((item) => <th key={item} className="px-4 py-3">{item}</th>)}</tr></thead>
          <tbody>{loading ? <tr><td colSpan={8} className="px-4 py-10 text-center text-gray-500">Loading payments…</td></tr> : payments.length ? payments.map((payment) => <tr key={payment.id} className="border-t border-[#eee3da]"><td className="px-4 py-3 font-medium text-[#6e263c]">{payment.payment_reference}</td><td className="px-4 py-3">{payment.seller?.seller_name ?? "Seller unavailable"}<p className="text-xs text-gray-500">{payment.seller?.seller_code ?? ""}</p></td><td className="px-4 py-3">{payment.payment_date}</td><td className="px-4 py-3">{currency.format(Number(payment.payment_amount))}</td><td className="px-4 py-3 capitalize">{payment.payment_mode.replaceAll("_", " ")}</td><td className="px-4 py-3">{payment.transaction_reference ?? "—"}</td><td className="px-4 py-3 capitalize">{payment.payment_status}</td><td className="px-4 py-3"><Link href={`/admin/seller-payments/transactions/${payment.id}`} className="text-[#6e263c] underline underline-offset-4">Open</Link></td></tr>) : <tr><td colSpan={8} className="px-4 py-10 text-center text-gray-500">No payments match these filters.</td></tr>}</tbody>
        </table>
      </div>
      <div className="mt-4 flex items-center justify-between text-sm text-gray-600"><span>{total} transaction(s)</span><div className="flex items-center gap-2"><button type="button" disabled={loading || page <= 1} onClick={() => void load(page - 1, filters)} className="border border-[#e5d8cf] px-4 py-2 text-[#6e263c] disabled:opacity-40">Previous</button><span>Page {page} of {Math.max(1, Math.ceil(total / pageSize))}</span><button type="button" disabled={loading || page * pageSize >= total} onClick={() => void load(page + 1, filters)} className="border border-[#e5d8cf] px-4 py-2 text-[#6e263c] disabled:opacity-40">Next</button></div></div>
    </section>
  );
}
