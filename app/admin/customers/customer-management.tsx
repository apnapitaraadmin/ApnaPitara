"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

type Customer = {
  id: string;
  customer_code: string;
  full_name: string;
  mobile_number: string;
  email: string | null;
  status: "active" | "inactive";
  created_at: string;
  otp_sent: boolean;
  otp_verified: boolean;
  otp_sent_at: string | null;
  verified_at: string | null;
  total_orders: number;
  delivered_orders: number;
  cancelled_orders: number;
  return_count: number;
  total_eligible_purchase_amount: number;
  average_order_value: number | null;
  first_order_at: string | null;
  last_order_at: string | null;
};
type ApiResult<T> = { success: boolean; message: string; data?: T };

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const formatTimestamp = (value: string | null) =>
  value ? new Date(value).toLocaleString("en-IN") : "—";
const sorts = [
  ["created_at", "Registration date"],
  ["full_name", "Name"],
  ["total_orders", "Total orders"],
  ["last_order_at", "Last order date"],
];

async function readApi<T>(response: Response): Promise<ApiResult<T>> {
  try {
    return await response.json() as ApiResult<T>;
  } catch {
    return { success: false, message: "The server returned an invalid response." };
  }
}

export default function CustomerManagement() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [orders, setOrders] = useState("all");
  const [registeredFrom, setRegisteredFrom] = useState("");
  const [registeredTo, setRegisteredTo] = useState("");
  const [firstOrderFrom, setFirstOrderFrom] = useState("");
  const [firstOrderTo, setFirstOrderTo] = useState("");
  const [lastOrderFrom, setLastOrderFrom] = useState("");
  const [lastOrderTo, setLastOrderTo] = useState("");
  const [sort, setSort] = useState("created_at");
  const [direction, setDirection] = useState("desc");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({
    search: "", status: "all", orders: "all", registeredFrom: "", registeredTo: "",
    firstOrderFrom: "", firstOrderTo: "", lastOrderFrom: "", lastOrderTo: "",
    sort: "created_at", direction: "desc",
  });

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ page: "1", sort: filters.sort, direction: filters.direction });
    if (filters.search) params.set("search", filters.search);
    if (filters.status !== "all") params.set("status", filters.status);
    if (filters.orders !== "all") params.set("orders", filters.orders);
    if (filters.registeredFrom) params.set("registered_from", filters.registeredFrom);
    if (filters.registeredTo) params.set("registered_to", filters.registeredTo);
    if (filters.firstOrderFrom) params.set("first_order_from", filters.firstOrderFrom);
    if (filters.firstOrderTo) params.set("first_order_to", filters.firstOrderTo);
    if (filters.lastOrderFrom) params.set("last_order_from", filters.lastOrderFrom);
    if (filters.lastOrderTo) params.set("last_order_to", filters.lastOrderTo);
    fetch(`/api/admin/customers?${params}`, { cache: "no-store" })
      .then(async (response) => {
        const result = await readApi<{ customers: Customer[]; total: number; page: number }>(response);
        if (!active) return;
        if (!response.ok || !result.success || !result.data) {
          setError(result.message || "Could not load customers.");
          return;
        }
        setCustomers(result.data.customers);
        setTotal(result.data.total);
        setPage(result.data.page);
      })
      .catch(() => {
        if (active) setError("Could not connect to customer management. Try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [filters]);

  async function loadPage(nextPage: number) {
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ page: String(nextPage), sort: filters.sort, direction: filters.direction });
    if (filters.search) params.set("search", filters.search);
    if (filters.status !== "all") params.set("status", filters.status);
    if (filters.orders !== "all") params.set("orders", filters.orders);
    if (filters.registeredFrom) params.set("registered_from", filters.registeredFrom);
    if (filters.registeredTo) params.set("registered_to", filters.registeredTo);
    if (filters.firstOrderFrom) params.set("first_order_from", filters.firstOrderFrom);
    if (filters.firstOrderTo) params.set("first_order_to", filters.firstOrderTo);
    if (filters.lastOrderFrom) params.set("last_order_from", filters.lastOrderFrom);
    if (filters.lastOrderTo) params.set("last_order_to", filters.lastOrderTo);
    try {
      const response = await fetch(`/api/admin/customers?${params}`, { cache: "no-store" });
      const result = await readApi<{ customers: Customer[]; total: number; page: number }>(response);
      if (!response.ok || !result.success || !result.data) {
        setError(result.message || "Could not load customers.");
        return;
      }
      setCustomers(result.data.customers);
      setTotal(result.data.total);
      setPage(result.data.page);
    } catch {
      setError("Could not connect to customer management. Try again.");
    } finally {
      setLoading(false);
    }
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setFilters({
      search: search.trim(), status, orders, registeredFrom, registeredTo,
      firstOrderFrom, firstOrderTo, lastOrderFrom, lastOrderTo, sort, direction,
    });
  }

  const pageSize = 25;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return (
    <section>
      <p className="text-xs font-semibold tracking-[0.2em] text-[#8b4654]">ADMIN DASHBOARD</p>
      <h1 className="mt-2 font-serif text-3xl text-[#6e263c] sm:text-4xl">Customer Management</h1>
      <p className="mt-2 text-sm text-gray-600">Customer profiles, order history, saved addresses, and actual purchase summaries.</p>
      <p className="mt-5 border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
        Customer records are created only when connected to an account or order flow. Existing guest orders without a customer profile link are not automatically merged.
      </p>
      {error && <p role="alert" className="mt-5 border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      <form onSubmit={applyFilters} className="mt-6 grid gap-3 border border-[#eee3da] bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-xs font-medium lg:col-span-2">Search name, customer ID, phone, email or order number<input value={search} onChange={(event) => setSearch(event.target.value)} maxLength={100} placeholder="Search customers" className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
        <label className="text-xs font-medium">Customer status<select value={status} onChange={(event) => setStatus(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 text-sm"><option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
        <label className="text-xs font-medium">Orders<select value={orders} onChange={(event) => setOrders(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 text-sm"><option value="all">All customers</option><option value="with_orders">With orders</option><option value="without_orders">Without orders</option></select></label>
        <label className="text-xs font-medium">Registered from<input type="date" value={registeredFrom} onChange={(event) => setRegisteredFrom(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
        <label className="text-xs font-medium">Registered to<input type="date" value={registeredTo} onChange={(event) => setRegisteredTo(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
        <label className="text-xs font-medium">First order from<input type="date" value={firstOrderFrom} onChange={(event) => setFirstOrderFrom(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
        <label className="text-xs font-medium">First order to<input type="date" value={firstOrderTo} onChange={(event) => setFirstOrderTo(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
        <label className="text-xs font-medium">Last order from<input type="date" value={lastOrderFrom} onChange={(event) => setLastOrderFrom(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
        <label className="text-xs font-medium">Last order to<input type="date" value={lastOrderTo} onChange={(event) => setLastOrderTo(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
        <label className="text-xs font-medium">Sort by<select value={sort} onChange={(event) => setSort(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 text-sm">{sorts.map(([value, name]) => <option key={value} value={value}>{name}</option>)}</select></label>
        <label className="text-xs font-medium">Order<select value={direction} onChange={(event) => setDirection(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 text-sm"><option value="desc">Descending</option><option value="asc">Ascending</option></select></label>
        <div className="flex items-end gap-2"><button type="submit" className="bg-[#6e263c] px-5 py-2.5 text-xs font-semibold tracking-widest text-white">FILTER</button><button type="button" onClick={() => { setLoading(true); setError(""); setSearch(""); setStatus("all"); setOrders("all"); setRegisteredFrom(""); setRegisteredTo(""); setFirstOrderFrom(""); setFirstOrderTo(""); setLastOrderFrom(""); setLastOrderTo(""); setSort("created_at"); setDirection("desc"); setFilters({ search: "", status: "all", orders: "all", registeredFrom: "", registeredTo: "", firstOrderFrom: "", firstOrderTo: "", lastOrderFrom: "", lastOrderTo: "", sort: "created_at", direction: "desc" }); }} className="border border-[#e5d8cf] px-4 py-2.5 text-xs font-semibold tracking-widest text-[#6e263c]">CLEAR</button></div>
      </form>

      <div className="mt-6 flex justify-between text-sm text-gray-600"><span>{loading ? "Loading customers…" : `${total} customer${total === 1 ? "" : "s"}`}</span><span>Page {page} of {pageCount}</span></div>
      <div className="mt-3 overflow-x-auto border border-[#eee3da] bg-white">
        <table className="w-full min-w-[1550px] text-left text-sm">
          <thead className="bg-[#fbf6f0] text-xs font-semibold text-[#6e263c]"><tr>{["Customer ID", "Customer", "Mobile", "Email", "OTP sent", "OTP sent at", "OTP verified", "Verified at", "Orders", "Total spent", "Last order", "Customer since", "Status", "Action"].map((item) => <th key={item} className="px-3 py-3">{item}</th>)}</tr></thead>
          <tbody>
            {!loading && customers.length === 0 && <tr><td colSpan={14} className="px-4 py-12 text-center text-gray-600">No customer profiles found. Guest order snapshots without a customer profile aren’t merged automatically.</td></tr>}
            {customers.map((customer) => <tr key={customer.id} className="border-t border-[#eee3da]">
              <td className="whitespace-nowrap px-3 py-4 font-medium text-[#6e263c]">{customer.customer_code}</td>
              <td className="px-3 py-4">{customer.full_name}</td><td className="whitespace-nowrap px-3 py-4">{customer.mobile_number}</td><td className="px-3 py-4">{customer.email ?? "—"}</td>
              <td className="px-3 py-4">{customer.otp_sent ? "Yes" : "No"}</td><td className="whitespace-nowrap px-3 py-4">{formatTimestamp(customer.otp_sent_at)}</td>
              <td className="px-3 py-4">{customer.otp_verified ? "Yes" : "No"}</td><td className="whitespace-nowrap px-3 py-4">{formatTimestamp(customer.verified_at)}</td>
              <td className="px-3 py-4">{customer.total_orders}</td><td className="whitespace-nowrap px-3 py-4">{currency.format(Number(customer.total_eligible_purchase_amount))}</td>
              <td className="whitespace-nowrap px-3 py-4">{customer.last_order_at ? new Date(customer.last_order_at).toLocaleDateString("en-IN") : "—"}</td><td className="whitespace-nowrap px-3 py-4">{new Date(customer.created_at).toLocaleDateString("en-IN")}</td>
              <td className="px-3 py-4"><span className={`px-2 py-1 text-xs ${customer.status === "active" ? "bg-green-50 text-green-800" : "bg-gray-100 text-gray-700"}`}>{customer.status}</span></td>
              <td className="px-3 py-4"><Link href={`/admin/customers/${customer.id}`} className="font-medium text-[#6e263c] underline underline-offset-4">View details</Link></td>
            </tr>)}
          </tbody>
        </table>
      </div>
      <div className="mt-5 flex justify-end gap-2"><button type="button" disabled={loading || page <= 1} onClick={() => void loadPage(page - 1)} className="border border-[#e5d8cf] px-4 py-2 text-sm text-[#6e263c] disabled:opacity-40">Previous</button><button type="button" disabled={loading || page >= pageCount} onClick={() => void loadPage(page + 1)} className="border border-[#e5d8cf] px-4 py-2 text-sm text-[#6e263c] disabled:opacity-40">Next</button></div>
    </section>
  );
}
