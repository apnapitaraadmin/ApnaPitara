"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";

type Summary = {
  seller_id: string;
  seller_code: string;
  seller_name: string;
  mobile_number: string | null;
  email: string | null;
  total_orders: number;
  total_products_sold: number;
  total_payable: number;
  total_paid: number;
  outstanding_balance: number;
  unsettled_orders: number;
  last_payment_date: string | null;
  payment_status: string;
};
type Dashboard = {
  total_seller_payable: number;
  total_paid: number;
  pending_settlement: number;
  partially_paid_amount: number;
  partially_paid_sellers: number;
  fully_settled: number;
  seller_count: number;
  pending_sellers: number;
  fully_paid_sellers: number;
  on_hold_sellers: number;
};
type ApiResult<T> = { success: boolean; message: string; data?: T };

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});
const statusLabels: Record<string, string> = {
  pending: "Pending",
  partially_paid: "Partially paid",
  fully_paid: "Fully paid",
  on_hold: "On hold",
};

async function readApi<T>(response: Response): Promise<ApiResult<T>> {
  try {
    return await response.json() as ApiResult<T>;
  } catch {
    return { success: false, message: "The server returned an invalid response." };
  }
}

function statusStyle(status: string) {
  if (status === "fully_paid") return "bg-green-50 text-green-800";
  if (status === "on_hold") return "bg-red-50 text-red-800";
  if (status === "partially_paid") return "bg-blue-50 text-blue-800";
  return "bg-amber-50 text-amber-900";
}

export default function SellerPaymentManagement() {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [sellers, setSellers] = useState<Summary[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [outstanding, setOutstanding] = useState("all");
  const [sort, setSort] = useState("outstanding");
  const [paymentFrom, setPaymentFrom] = useState("");
  const [paymentTo, setPaymentTo] = useState("");
  const [filters, setFilters] = useState({ search: "", status: "all", outstanding: "all", sort: "outstanding", paymentFrom: "", paymentTo: "" });
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSellers = useCallback(async (nextPage: number, currentFilters: typeof filters) => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({
      page: String(nextPage),
      status: currentFilters.status,
      outstanding: currentFilters.outstanding,
      sort: currentFilters.sort,
    });
    if (currentFilters.search) params.set("search", currentFilters.search);
    if (currentFilters.paymentFrom) params.set("payment_from", currentFilters.paymentFrom);
    if (currentFilters.paymentTo) params.set("payment_to", currentFilters.paymentTo);
    try {
      const response = await fetch(`/api/admin/seller-payments/sellers?${params}`, { cache: "no-store" });
      const result = await readApi<{ sellers: Summary[]; total: number; page: number }>(response);
      if (!response.ok || !result.success || !result.data) {
        setError(result.message || "Could not load seller settlements.");
        return;
      }
      setSellers(result.data.sellers);
      setTotal(result.data.total);
      setPage(result.data.page);
    } catch {
      setError("Could not connect to seller payments. Try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/admin/seller-payments", { cache: "no-store" }).then(readApi<Dashboard>),
      fetch("/api/admin/seller-payments/sellers?page=1", { cache: "no-store" }).then(readApi<{ sellers: Summary[]; total: number; page: number }>),
    ]).then(([dashboardResult, sellerResult]) => {
      if (!active) return;
      if (!dashboardResult.success || !dashboardResult.data) {
        setError(dashboardResult.message || "Could not load settlement totals.");
      } else {
        setDashboard(dashboardResult.data);
      }
      if (!sellerResult.success || !sellerResult.data) {
        setError(sellerResult.message || "Could not load seller settlements.");
      } else {
        setSellers(sellerResult.data.sellers);
        setTotal(sellerResult.data.total);
        setPage(sellerResult.data.page);
      }
    }).catch(() => {
      if (active) setError("Could not connect to seller payments. Try again.");
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = { search: search.trim(), status, outstanding, sort, paymentFrom, paymentTo };
    setFilters(next);
    void loadSellers(1, next);
  }

  const pageSize = 25;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const cards = [
    ["Total seller payable", dashboard ? currency.format(Number(dashboard.total_seller_payable)) : "—"],
    ["Paid", dashboard ? currency.format(Number(dashboard.total_paid)) : "—"],
    ["Outstanding", dashboard ? currency.format(Number(dashboard.pending_settlement)) : "—"],
    ["Partially paid", dashboard ? `${currency.format(Number(dashboard.partially_paid_amount))} · ${dashboard.partially_paid_sellers} sellers` : "—"],
    ["Fully settled", dashboard ? currency.format(Number(dashboard.fully_settled)) : "—"],
    ["Sellers with activity", dashboard ? String(dashboard.seller_count) : "—"],
  ];

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-[#8b4654]">ADMIN DASHBOARD</p>
          <h1 className="mt-2 font-serif text-3xl text-[#6e263c] sm:text-4xl">Seller Payments &amp; Settlements</h1>
          <p className="mt-2 max-w-3xl text-sm text-gray-600">Track reconciled seller payables, allocated payments, outstanding balances, and recorded expenses.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/seller-payments/transactions" className="border border-[#e5d8cf] px-4 py-2.5 text-sm font-medium text-[#6e263c] hover:bg-[#f9f4ef]">Payment history</Link>
          <Link href="/admin/seller-payments/reports" className="border border-[#e5d8cf] px-4 py-2.5 text-sm font-medium text-[#6e263c] hover:bg-[#f9f4ef]">Reports</Link>
        </div>
      </div>

      <p className="mt-5 border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
        Seller prices are not present in the inspected product or order snapshots. Reconcile each seller/order with a verified agreed amount before recording payments; customer selling prices are never used as seller cost.
      </p>
      {error && <p role="alert" className="mt-5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([label, value]) => (
          <article key={label} className="border border-[#eee3da] bg-white p-4">
            <p className="text-xs font-medium text-gray-500">{label}</p>
            <p className="mt-2 font-serif text-2xl text-[#6e263c]">{value}</p>
          </article>
        ))}
      </div>

      <form onSubmit={applyFilters} className="mt-7 grid gap-3 border border-[#eee3da] bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-xs font-medium lg:col-span-2">Search seller name or code
          <input value={search} onChange={(event) => setSearch(event.target.value)} maxLength={100} placeholder="Seller name or code" className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" />
        </label>
        <label className="text-xs font-medium">Payment status
          <select value={status} onChange={(event) => setStatus(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 text-sm">
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="partially_paid">Partially paid</option>
            <option value="fully_paid">Fully paid</option>
            <option value="on_hold">On hold</option>
          </select>
        </label>
        <label className="text-xs font-medium">Outstanding balance
          <select value={outstanding} onChange={(event) => setOutstanding(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 text-sm">
            <option value="all">Any balance</option>
            <option value="positive">Positive</option>
            <option value="zero">Zero</option>
          </select>
        </label>
        <label className="text-xs font-medium">Sort by
          <select value={sort} onChange={(event) => setSort(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 text-sm">
            <option value="outstanding">Highest outstanding</option>
            <option value="name">Seller name</option>
            <option value="newest">Last payment</option>
          </select>
        </label>
        <label className="text-xs font-medium">Last payment from<input type="date" value={paymentFrom} onChange={(event) => setPaymentFrom(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
        <label className="text-xs font-medium">Last payment to<input type="date" value={paymentTo} onChange={(event) => setPaymentTo(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
        <div className="flex items-end gap-2 lg:col-span-5">
          <button type="submit" className="bg-[#6e263c] px-5 py-2.5 text-xs font-semibold tracking-widest text-white hover:bg-[#531b2d]">APPLY FILTERS</button>
          <button type="button" onClick={() => { setSearch(""); setStatus("all"); setOutstanding("all"); setSort("outstanding"); setPaymentFrom(""); setPaymentTo(""); const next = { search: "", status: "all", outstanding: "all", sort: "outstanding", paymentFrom: "", paymentTo: "" }; setFilters(next); void loadSellers(1, next); }} className="border border-[#e5d8cf] px-5 py-2.5 text-xs font-semibold tracking-widest text-[#6e263c]">CLEAR</button>
        </div>
      </form>

      <div className="mt-5 overflow-x-auto border border-[#eee3da] bg-white">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead className="bg-[#fbf6f0] text-xs font-semibold text-[#6e263c]">
            <tr>{["Seller", "Total orders", "Payable", "Paid", "Outstanding", "Status", "Last payment", ""].map((heading) => <th key={heading} className="px-4 py-3">{heading}</th>)}</tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan={8} className="px-4 py-10 text-center text-gray-500">Loading seller settlements…</td></tr>
              : sellers.length ? sellers.map((seller) => (
                <tr key={seller.seller_id} className="border-t border-[#eee3da]">
                  <td className="px-4 py-3"><p className="font-medium text-[#6e263c]">{seller.seller_name}</p><p className="text-xs text-gray-500">{seller.seller_code}</p></td>
                  <td className="px-4 py-3">{seller.total_orders}</td>
                  <td className="px-4 py-3">{currency.format(Number(seller.total_payable))}</td>
                  <td className="px-4 py-3">{currency.format(Number(seller.total_paid))}</td>
                  <td className="px-4 py-3 font-semibold">{currency.format(Number(seller.outstanding_balance))}</td>
                  <td className="px-4 py-3"><span className={`inline-flex px-2 py-1 text-xs ${statusStyle(seller.payment_status)}`}>{statusLabels[seller.payment_status] ?? seller.payment_status}</span></td>
                  <td className="px-4 py-3">{seller.last_payment_date ?? "—"}</td>
                  <td className="px-4 py-3"><Link href={`/admin/seller-payments/${seller.seller_id}`} className="font-medium text-[#6e263c] underline underline-offset-4">View details</Link></td>
                </tr>
              )) : <tr><td colSpan={8} className="px-4 py-10 text-center text-gray-500">No reconciled seller settlements match these filters.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex items-center justify-between text-sm text-gray-600">
        <span>{total} seller{total === 1 ? "" : "s"}</span>
        <div className="flex gap-2">
          <button type="button" disabled={loading || page <= 1} onClick={() => void loadSellers(page - 1, filters)} className="border border-[#e5d8cf] px-4 py-2 text-[#6e263c] disabled:opacity-40">Previous</button>
          <span className="px-2 py-2">Page {page} of {pageCount}</span>
          <button type="button" disabled={loading || page >= pageCount} onClick={() => void loadSellers(page + 1, filters)} className="border border-[#e5d8cf] px-4 py-2 text-[#6e263c] disabled:opacity-40">Next</button>
        </div>
      </div>
    </section>
  );
}
