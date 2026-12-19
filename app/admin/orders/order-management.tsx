"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";

type Order = {
  id: string;
  order_number: string;
  customer_name: string;
  customer_mobile: string;
  subtotal: number;
  discount_amount: number;
  shipping_charge: number;
  total_amount: number;
  payment_status: string;
  order_status: string;
  created_at: string;
  total_items: number;
};
type Seller = { id: string; seller_name: string; seller_code: string };
type ApiResult<T> = { success: boolean; message: string; data?: T };

const orderStatusOptions = [
  "pending_payment", "confirmed", "processing", "dispatched",
  "out_for_delivery", "delivered", "cancelled", "return_requested", "returned",
];
const paymentStatusOptions = ["pending", "paid", "failed", "partially_refunded", "refunded"];
const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

async function readApi<T>(response: Response): Promise<ApiResult<T>> {
  try {
    return await response.json() as ApiResult<T>;
  } catch {
    return { success: false, message: "The server returned an invalid response." };
  }
}

function label(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function statusStyle(value: string) {
  if (value === "paid" || value === "delivered" || value === "confirmed") return "bg-green-50 text-green-800";
  if (value === "cancelled" || value === "failed" || value === "refunded") return "bg-red-50 text-red-800";
  return "bg-amber-50 text-amber-900";
}

export default function OrderManagement() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [sellerId, setSellerId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({ search: "", status: "all", paymentStatus: "all", sellerId: "", from: "", to: "" });

  const loadOrders = useCallback(async (nextPage: number, currentFilters: typeof filters) => {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ page: String(nextPage) });
    if (currentFilters.search) params.set("search", currentFilters.search);
    if (currentFilters.status !== "all") params.set("status", currentFilters.status);
    if (currentFilters.paymentStatus !== "all") params.set("payment_status", currentFilters.paymentStatus);
    if (currentFilters.sellerId) params.set("seller_id", currentFilters.sellerId);
    if (currentFilters.from) params.set("from", currentFilters.from);
    if (currentFilters.to) params.set("to", currentFilters.to);
    try {
      const response = await fetch(`/api/admin/orders?${params}`, { cache: "no-store" });
      const result = await readApi<{ orders: Order[]; total: number; page: number }>(response);
      if (!response.ok || !result.success || !result.data) {
        setError(result.message || "Could not load orders.");
        return;
      }
      setOrders(result.data.orders);
      setTotal(result.data.total);
      setPage(result.data.page);
    } catch {
      setError("Could not connect to the order service. Try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ page: "1" });
    if (filters.search) params.set("search", filters.search);
    if (filters.status !== "all") params.set("status", filters.status);
    if (filters.paymentStatus !== "all") params.set("payment_status", filters.paymentStatus);
    if (filters.sellerId) params.set("seller_id", filters.sellerId);
    if (filters.from) params.set("from", filters.from);
    if (filters.to) params.set("to", filters.to);

    fetch(`/api/admin/orders?${params}`, { cache: "no-store" })
      .then(async (response) => {
        const result = await readApi<{ orders: Order[]; total: number; page: number }>(response);
        if (!active) return;
        if (!response.ok || !result.success || !result.data) {
          setError(result.message || "Could not load orders.");
          return;
        }
        setOrders(result.data.orders);
        setTotal(result.data.total);
        setPage(result.data.page);
      })
      .catch(() => {
        if (active) setError("Could not connect to the order service. Try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [filters, loadOrders]);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/sellers?include_inactive=true", { cache: "no-store" })
      .then(readApi<Seller[]>)
      .then((result) => {
        if (active && result.success && result.data) setSellers(result.data);
      })
      .catch(() => {
        if (active) setError("Could not load sellers for the order filter.");
      });
    return () => { active = false; };
  }, []);

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFilters({ search: search.trim(), status, paymentStatus, sellerId, from, to });
  }

  const pageSize = 25;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <section>
      <div>
        <p className="text-xs font-semibold tracking-[0.2em] text-[#8b4654]">ADMIN DASHBOARD</p>
        <h1 className="mt-2 font-serif text-3xl text-[#6e263c] sm:text-4xl">Order Management</h1>
        <p className="mt-2 text-sm text-gray-600">Review customer orders, verify payments, and coordinate seller fulfilment.</p>
      </div>

      {error && <p role="alert" className="mt-6 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}

      <form onSubmit={applyFilters} className="mt-7 grid gap-3 border border-[#eee3da] bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-medium lg:col-span-2">Search order, customer or mobile
          <input value={search} onChange={(event) => setSearch(event.target.value)} maxLength={100} placeholder="Order number, customer or phone" className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" />
        </label>
        <label className="text-xs font-medium">Order status
          <select value={status} onChange={(event) => setStatus(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 text-sm">
            <option value="all">All statuses</option>
            {orderStatusOptions.map((item) => <option key={item} value={item}>{label(item)}</option>)}
          </select>
        </label>
        <label className="text-xs font-medium">Payment status
          <select value={paymentStatus} onChange={(event) => setPaymentStatus(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 text-sm">
            <option value="all">All payment statuses</option>
            {paymentStatusOptions.map((item) => <option key={item} value={item}>{label(item)}</option>)}
          </select>
        </label>
        <label className="text-xs font-medium">Seller
          <select value={sellerId} onChange={(event) => setSellerId(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 text-sm">
            <option value="">All sellers</option>
            {sellers.map((seller) => <option key={seller.id} value={seller.id}>{seller.seller_name} ({seller.seller_code})</option>)}
          </select>
        </label>
        <label className="text-xs font-medium">From date<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
        <label className="text-xs font-medium">To date<input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
        <div className="flex items-end gap-2">
          <button type="submit" className="bg-[#6e263c] px-5 py-2.5 text-xs font-semibold tracking-widest text-white">FILTER</button>
          <button type="button" onClick={() => { setSearch(""); setStatus("all"); setPaymentStatus("all"); setSellerId(""); setFrom(""); setTo(""); setFilters({ search: "", status: "all", paymentStatus: "all", sellerId: "", from: "", to: "" }); }} className="border border-[#e5d8cf] px-4 py-2.5 text-xs font-semibold tracking-widest text-[#6e263c]">CLEAR</button>
        </div>
      </form>

      <div className="mt-6 flex items-center justify-between text-sm text-gray-600">
        <span>{loading ? "Loading orders…" : `${total} order${total === 1 ? "" : "s"}`}</span>
        <span>Page {page} of {pageCount}</span>
      </div>
      <div className="mt-3 overflow-x-auto border border-[#eee3da] bg-white">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead className="bg-[#fbf6f0] text-xs font-semibold text-[#6e263c]">
            <tr>{["Order", "Date", "Customer", "Mobile", "Items", "Amount", "Payment", "Order status", "Action"].map((heading) => <th key={heading} className="px-4 py-3">{heading}</th>)}</tr>
          </thead>
          <tbody>
            {!loading && orders.length === 0 && <tr><td colSpan={9} className="px-4 py-12 text-center text-gray-600">No orders found.</td></tr>}
            {orders.map((order) => (
              <tr key={order.id} className="border-t border-[#eee3da]">
                <td className="whitespace-nowrap px-4 py-4 font-semibold text-[#6e263c]">{order.order_number}</td>
                <td className="whitespace-nowrap px-4 py-4">{new Date(order.created_at).toLocaleString("en-IN")}</td>
                <td className="px-4 py-4">{order.customer_name}</td>
                <td className="whitespace-nowrap px-4 py-4">{order.customer_mobile}</td>
                <td className="px-4 py-4">{order.total_items}</td>
                <td className="whitespace-nowrap px-4 py-4">{currency.format(Number(order.total_amount))}</td>
                <td className="px-4 py-4"><span className={`inline-flex px-2.5 py-1 text-xs ${statusStyle(order.payment_status)}`}>{label(order.payment_status)}</span></td>
                <td className="px-4 py-4"><span className={`inline-flex px-2.5 py-1 text-xs ${statusStyle(order.order_status)}`}>{label(order.order_status)}</span></td>
                <td className="px-4 py-4"><Link href={`/admin/orders/${order.id}`} className="font-medium text-[#6e263c] underline underline-offset-4">View details</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" disabled={loading || page <= 1} onClick={() => void loadOrders(page - 1, filters)} className="border border-[#e5d8cf] px-4 py-2 text-sm text-[#6e263c] disabled:opacity-40">Previous</button>
        <button type="button" disabled={loading || page >= pageCount} onClick={() => void loadOrders(page + 1, filters)} className="border border-[#e5d8cf] px-4 py-2 text-sm text-[#6e263c] disabled:opacity-40">Next</button>
      </div>
    </section>
  );
}
