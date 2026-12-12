"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";

type Customer = {
  id: string;
  customer_code: string;
  full_name: string;
  mobile_number: string;
  email: string | null;
  status: "active" | "inactive";
  created_at: string;
  updated_at: string;
};
type Address = {
  id: string;
  address_type: "home" | "office" | "other";
  recipient_name: string;
  mobile_number: string;
  house_number: string | null;
  street: string;
  landmark: string | null;
  city: string;
  district: string | null;
  state: string;
  pincode: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
};
type Order = {
  id: string;
  order_number: string;
  created_at: string;
  total_amount: number;
  payment_status: string;
  order_status: string;
  total_items: number;
};
type Activity = {
  id: string;
  event_type: string;
  description: string;
  actor_type: string;
  created_at: string;
  source: string;
};
type Stats = {
  total_orders: number;
  delivered_orders: number;
  cancelled_orders: number;
  return_count: number;
  total_eligible_purchase_amount: number;
  average_order_value: number | null;
  last_order_at: string | null;
};
type Details = {
  customer: Customer;
  addresses: Address[];
  statistics: Stats | null;
  orders: Order[];
  activity: Activity[];
};
type ApiResult<T> = { success: boolean; message: string; data?: T };
type AddressDraft = {
  address_type: "home" | "office" | "other";
  recipient_name: string;
  mobile_number: string;
  house_number: string;
  street: string;
  landmark: string;
  city: string;
  district: string;
  state: string;
  pincode: string;
  is_default: boolean;
};

const emptyAddress = (): AddressDraft => ({
  address_type: "home",
  recipient_name: "",
  mobile_number: "",
  house_number: "",
  street: "",
  landmark: "",
  city: "",
  district: "",
  state: "",
  pincode: "",
  is_default: false,
});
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

function dateTime(value: string | null | undefined) {
  return value ? new Date(value).toLocaleString("en-IN") : "—";
}

export default function CustomerDetails({ customerId }: { customerId: string }) {
  const [details, setDetails] = useState<Details | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [fullName, setFullName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [addressDraft, setAddressDraft] = useState<AddressDraft>(emptyAddress);
  const [editingAddressId, setEditingAddressId] = useState("");

  const loadDetails = useCallback(async () => {
    setError("");
    try {
      const response = await fetch(`/api/admin/customers/${customerId}`, { cache: "no-store" });
      const result = await readApi<Details>(response);
      if (!response.ok || !result.success || !result.data) {
        setError(result.message || "Could not load customer.");
        return;
      }
      setDetails(result.data);
      setFullName(result.data.customer.full_name);
      setMobile(result.data.customer.mobile_number);
      setEmail(result.data.customer.email ?? "");
    } catch {
      setError("Could not connect to customer management. Try again.");
    }
  }, [customerId]);

  useEffect(() => {
    let active = true;
    fetch(`/api/admin/customers/${customerId}`, { cache: "no-store" })
      .then(async (response) => {
        const result = await readApi<Details>(response);
        if (!active) return;
        if (!response.ok || !result.success || !result.data) {
          setError(result.message || "Could not load customer.");
          return;
        }
        setDetails(result.data);
        setFullName(result.data.customer.full_name);
        setMobile(result.data.customer.mobile_number);
        setEmail(result.data.customer.email ?? "");
      })
      .catch(() => {
        if (active) setError("Could not connect to customer management. Try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [customerId]);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/customers/${customerId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: fullName, mobile_number: mobile, email }),
      });
      const result = await readApi<Customer>(response);
      if (!response.ok || !result.success || !result.data) {
        setError(result.message || "Could not save customer profile.");
        return;
      }
      setMessage("Customer profile updated.");
      await loadDetails();
    } catch {
      setError("Could not connect to customer management. Try again.");
    } finally {
      setSaving(false);
    }
  }

  async function changeStatus() {
    if (!details) return;
    const nextStatus = details.customer.status === "active" ? "inactive" : "active";
    if (!window.confirm(`${nextStatus === "inactive" ? "Deactivate" : "Reactivate"} ${details.customer.full_name}? Existing order history will be retained.`)) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/customers/${customerId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const result = await readApi(response);
      if (!response.ok || !result.success) {
        setError(result.message || "Could not change customer status.");
        return;
      }
      setMessage(`Customer ${nextStatus}.`);
      await loadDetails();
    } catch {
      setError("Could not connect to customer management. Try again.");
    } finally {
      setSaving(false);
    }
  }

  function editAddress(address: Address) {
    setEditingAddressId(address.id);
    setAddressDraft({
      address_type: address.address_type,
      recipient_name: address.recipient_name,
      mobile_number: address.mobile_number,
      house_number: address.house_number ?? "",
      street: address.street,
      landmark: address.landmark ?? "",
      city: address.city,
      district: address.district ?? "",
      state: address.state,
      pincode: address.pincode,
      is_default: address.is_default,
    });
  }

  async function saveAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(
        editingAddressId
          ? `/api/admin/customers/${customerId}/addresses/${editingAddressId}`
          : `/api/admin/customers/${customerId}/addresses`,
        {
          method: editingAddressId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(addressDraft),
        },
      );
      const result = await readApi(response);
      if (!response.ok || !result.success) {
        setError(result.message || "Could not save address.");
        return;
      }
      setMessage(editingAddressId ? "Address updated." : "Address added.");
      setEditingAddressId("");
      setAddressDraft(emptyAddress());
      await loadDetails();
    } catch {
      setError("Could not connect to customer management. Try again.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteAddress(address: Address) {
    if (!window.confirm(`Remove ${address.address_type} address for ${address.recipient_name}?`)) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(`/api/admin/customers/${customerId}/addresses/${address.id}`, { method: "DELETE" });
      const result = await readApi(response);
      if (!response.ok || !result.success) {
        setError(result.message || "Could not remove address.");
        return;
      }
      setMessage("Address removed. Historical order addresses are unchanged.");
      await loadDetails();
    } catch {
      setError("Could not connect to customer management. Try again.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p role="status" className="py-16 text-center text-sm text-gray-600">Loading customer details…</p>;
  if (!details) return <section><Link href="/admin/customers" className="text-sm text-[#6e263c] underline">← Back to customers</Link>{error && <p role="alert" className="mt-5 border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}</section>;

  const { customer, addresses, statistics, orders, activity } = details;
  const cards = [
    ["Total orders", statistics?.total_orders ?? 0],
    ["Delivered", statistics?.delivered_orders ?? 0],
    ["Cancelled", statistics?.cancelled_orders ?? 0],
    ["Returns", statistics?.return_count ?? 0],
    ["Eligible spend", currency.format(Number(statistics?.total_eligible_purchase_amount ?? 0))],
    ["Average order", statistics?.average_order_value === null || statistics?.average_order_value === undefined ? "—" : currency.format(Number(statistics.average_order_value))],
  ];

  return (
    <section>
      <Link href="/admin/customers" className="text-sm font-medium text-[#6e263c] underline underline-offset-4">← Back to customers</Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-xs font-semibold tracking-[0.2em] text-[#8b4654]">CUSTOMER PROFILE</p><h1 className="mt-2 font-serif text-3xl text-[#6e263c]">{customer.full_name}</h1><p className="mt-1 text-sm text-gray-600">{customer.customer_code}</p></div>
        <button type="button" disabled={saving} onClick={() => void changeStatus()} className={`px-4 py-2.5 text-xs font-semibold tracking-widest disabled:opacity-50 ${customer.status === "active" ? "border border-red-300 text-red-800" : "bg-[#6e263c] text-white"}`}>{customer.status === "active" ? "DEACTIVATE CUSTOMER" : "REACTIVATE CUSTOMER"}</button>
      </div>
      {message && <p role="status" className="mt-5 border border-green-200 bg-green-50 p-3 text-sm text-green-900">{message}</p>}
      {error && <p role="alert" className="mt-5 border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      <section className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([name, value]) => <div key={name} className="border border-[#eee3da] bg-white p-4"><p className="text-xs text-gray-500">{name}</p><p className="mt-2 font-serif text-2xl text-[#6e263c]">{value}</p></div>)}
      </section>
      <p className="mt-3 text-xs text-gray-500">Completed purchase totals include delivered, paid orders only. Refunded, partially refunded, returned, cancelled, and unpaid orders are excluded because exact refund amounts are not available in the schema.</p>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="border border-[#eee3da] bg-white p-5">
          <h2 className="font-serif text-xl text-[#6e263c]">Personal information</h2>
          <form onSubmit={saveProfile} className="mt-4 space-y-3">
            <label className="block text-xs font-medium">Full name<input required maxLength={160} value={fullName} onChange={(event) => setFullName(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
            <label className="block text-xs font-medium">Mobile number<input required type="tel" inputMode="numeric" pattern="[0-9+() -]{10,20}" value={mobile} onChange={(event) => setMobile(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
            <label className="block text-xs font-medium">Email address<input type="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
            <dl className="grid gap-3 border-t border-[#eee3da] pt-3 text-xs sm:grid-cols-2">
              <div><dt className="text-gray-500">Customer ID</dt><dd className="mt-1">{customer.customer_code}</dd></div>
              <div><dt className="text-gray-500">Status</dt><dd className="mt-1 capitalize">{customer.status}</dd></div>
              <div><dt className="text-gray-500">Customer since</dt><dd className="mt-1">{dateTime(customer.created_at)}</dd></div>
              <div><dt className="text-gray-500">Updated</dt><dd className="mt-1">{dateTime(customer.updated_at)}</dd></div>
              <div><dt className="text-gray-500">Last login</dt><dd className="mt-1">Not available (customer login tracking isn’t integrated)</dd></div>
              <div><dt className="text-gray-500">Last order</dt><dd className="mt-1">{dateTime(statistics?.last_order_at)}</dd></div>
            </dl>
            <button type="submit" disabled={saving} className="bg-[#6e263c] px-4 py-2.5 text-xs font-semibold tracking-widest text-white disabled:opacity-50">SAVE PROFILE</button>
          </form>
        </section>

        <section className="border border-[#eee3da] bg-white p-5">
          <h2 className="font-serif text-xl text-[#6e263c]">Saved addresses</h2>
          {addresses.length === 0 && <p className="mt-3 text-sm text-gray-600">No saved addresses.</p>}
          <div className="mt-4 space-y-3">
            {addresses.map((address) => <article key={address.id} className="border border-[#eee3da] bg-[#fffdf9] p-4">
              <div className="flex justify-between gap-3"><h3 className="font-semibold capitalize text-[#6e263c]">{address.address_type}{address.is_default ? " · Default" : ""}</h3><span className="text-xs text-gray-500">{address.mobile_number}</span></div>
              <p className="mt-2 text-sm">{address.recipient_name}</p>
              <p className="text-sm text-gray-600">{[address.house_number, address.street, address.landmark, address.city, address.district, address.state, address.pincode].filter(Boolean).join(", ")}</p>
              <div className="mt-3 flex gap-4 text-xs"><button type="button" onClick={() => editAddress(address)} className="text-[#6e263c] underline">Edit</button><button type="button" disabled={saving} onClick={() => void deleteAddress(address)} className="text-red-700 underline disabled:opacity-50">Delete</button></div>
            </article>)}
          </div>
          <form onSubmit={saveAddress} className="mt-5 space-y-3 border-t border-[#eee3da] pt-4">
            <h3 className="font-medium text-[#6e263c]">{editingAddressId ? "Edit address" : "Add address"}</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-medium">Type<select value={addressDraft.address_type} onChange={(event) => setAddressDraft({ ...addressDraft, address_type: event.target.value as AddressDraft["address_type"] })} className="mt-1 w-full border border-[#e5d8cf] bg-white px-2 py-2 text-sm"><option value="home">Home</option><option value="office">Office</option><option value="other">Other</option></select></label>
              <label className="text-xs font-medium">Recipient<input required maxLength={160} value={addressDraft.recipient_name} onChange={(event) => setAddressDraft({ ...addressDraft, recipient_name: event.target.value })} className="mt-1 w-full border border-[#e5d8cf] px-2 py-2 text-sm" /></label>
              <label className="text-xs font-medium">Mobile<input required type="tel" pattern="[0-9+() -]{10,20}" value={addressDraft.mobile_number} onChange={(event) => setAddressDraft({ ...addressDraft, mobile_number: event.target.value })} className="mt-1 w-full border border-[#e5d8cf] px-2 py-2 text-sm" /></label>
              <label className="text-xs font-medium">House / flat<input maxLength={160} value={addressDraft.house_number} onChange={(event) => setAddressDraft({ ...addressDraft, house_number: event.target.value })} className="mt-1 w-full border border-[#e5d8cf] px-2 py-2 text-sm" /></label>
              <label className="text-xs font-medium sm:col-span-2">Street / locality<input required maxLength={240} value={addressDraft.street} onChange={(event) => setAddressDraft({ ...addressDraft, street: event.target.value })} className="mt-1 w-full border border-[#e5d8cf] px-2 py-2 text-sm" /></label>
              <label className="text-xs font-medium">Landmark<input maxLength={240} value={addressDraft.landmark} onChange={(event) => setAddressDraft({ ...addressDraft, landmark: event.target.value })} className="mt-1 w-full border border-[#e5d8cf] px-2 py-2 text-sm" /></label>
              <label className="text-xs font-medium">City<input required maxLength={120} value={addressDraft.city} onChange={(event) => setAddressDraft({ ...addressDraft, city: event.target.value })} className="mt-1 w-full border border-[#e5d8cf] px-2 py-2 text-sm" /></label>
              <label className="text-xs font-medium">District<input maxLength={120} value={addressDraft.district} onChange={(event) => setAddressDraft({ ...addressDraft, district: event.target.value })} className="mt-1 w-full border border-[#e5d8cf] px-2 py-2 text-sm" /></label>
              <label className="text-xs font-medium">State<input required maxLength={120} value={addressDraft.state} onChange={(event) => setAddressDraft({ ...addressDraft, state: event.target.value })} className="mt-1 w-full border border-[#e5d8cf] px-2 py-2 text-sm" /></label>
              <label className="text-xs font-medium">PIN code<input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={addressDraft.pincode} onChange={(event) => setAddressDraft({ ...addressDraft, pincode: event.target.value.replace(/\D/g, "").slice(0, 6) })} className="mt-1 w-full border border-[#e5d8cf] px-2 py-2 text-sm" /></label>
            </div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={addressDraft.is_default} onChange={(event) => setAddressDraft({ ...addressDraft, is_default: event.target.checked })} />Make this the default address</label>
            <div className="flex gap-2"><button type="submit" disabled={saving} className="bg-[#6e263c] px-4 py-2.5 text-xs font-semibold tracking-widest text-white disabled:opacity-50">{editingAddressId ? "SAVE ADDRESS" : "ADD ADDRESS"}</button>{editingAddressId && <button type="button" onClick={() => { setEditingAddressId(""); setAddressDraft(emptyAddress()); }} className="border border-[#e5d8cf] px-4 py-2.5 text-xs font-semibold tracking-widest text-[#6e263c]">CANCEL</button>}</div>
          </form>
        </section>
      </div>

      <section className="mt-5 border border-[#eee3da] bg-white p-5">
        <h2 className="font-serif text-xl text-[#6e263c]">Order history</h2>
        {orders.length === 0 ? <p className="mt-3 text-sm text-gray-600">No orders are linked to this customer profile.</p> : (
          <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead className="bg-[#fbf6f0] text-xs text-[#6e263c]"><tr>{["Order", "Date", "Items", "Amount", "Payment", "Status"].map((item) => <th key={item} className="px-3 py-3">{item}</th>)}</tr></thead><tbody>{orders.map((order) => <tr key={order.id} className="border-t border-[#eee3da]"><td className="px-3 py-3"><Link href={`/admin/orders/${order.id}`} className="font-medium text-[#6e263c] underline">{order.order_number}</Link></td><td className="whitespace-nowrap px-3 py-3">{dateTime(order.created_at)}</td><td className="px-3 py-3">{order.total_items}</td><td className="whitespace-nowrap px-3 py-3">{currency.format(Number(order.total_amount))}</td><td className="px-3 py-3 capitalize">{label(order.payment_status)}</td><td className="px-3 py-3">{label(order.order_status)}</td></tr>)}</tbody></table></div>
        )}
      </section>

      <section className="mt-5 border border-[#eee3da] bg-white p-5">
        <h2 className="font-serif text-xl text-[#6e263c]">Customer activity</h2>
        <p className="mt-1 text-xs text-gray-500">Only recorded profile/address changes and linked order activity are shown. Login or browsing activity is not collected.</p>
        {activity.length === 0 ? <p className="mt-3 text-sm text-gray-600">No activity is available.</p> : <ol className="mt-4 space-y-4 border-l border-[#e5d8cf] pl-5">{activity.map((event) => <li key={`${event.source}-${event.id}`} className="relative text-sm"><span className="absolute -left-[1.55rem] top-1.5 h-2 w-2 rounded-full bg-[#8b4654]" /><p>{event.description}</p><p className="mt-1 text-xs text-gray-500">{dateTime(event.created_at)} · {event.actor_type}</p></li>)}</ol>}
      </section>
    </section>
  );
}
