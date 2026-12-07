"use client";

import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useState } from "react";

type Seller = {
  id: string;
  seller_name: string;
  seller_code: string;
  mobile_number: string | null;
};
type Order = {
  id: string;
  order_number: string;
  customer_name: string;
  customer_mobile: string;
  customer_email: string | null;
  shipping_address: string;
  city: string;
  state: string;
  pincode: string;
  landmark: string | null;
  subtotal: number;
  discount_amount: number;
  shipping_charge: number;
  total_amount: number;
  payment_method: string;
  payment_status: string;
  order_status: string;
  created_at: string;
};
type OrderItem = {
  id: string;
  seller_id: string;
  seller: Seller | null;
  product_name: string;
  product_code: string;
  sku: string;
  colour: string;
  size: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  product_image_url: string | null;
};
type Payment = {
  id: string;
  created_at: string;
  payment_method: string;
  payment_status: string;
  amount: number;
  transaction_reference: string | null;
  paid_at: string | null;
  verified_at: string | null;
  remarks: string | null;
};
type TimelineEvent = {
  id: string;
  event_type: string;
  description: string;
  created_at: string;
  actor_type: string;
};
type Fulfilment = {
  id: string;
  seller_id: string;
  seller: Seller | null;
  fulfilment_status: string;
  whatsapp_message_status: string;
  courier_name: string | null;
  tracking_number: string | null;
  expected_delivery_at: string | null;
  remarks: string | null;
  items: Array<{ order_item_id: string; quantity: number }>;
};
type Details = {
  order: Order;
  items: OrderItem[];
  payments: Payment[];
  status_history: Array<{ id: string; previous_status: string | null; new_status: string; remarks: string | null; created_at: string }>;
  fulfilments: Fulfilment[];
  activity: TimelineEvent[];
};
type ApiResult<T> = { success: boolean; message: string; data?: T };

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const transitions: Record<string, string[]> = {
  pending_payment: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["dispatched", "cancelled"],
  dispatched: ["out_for_delivery", "delivered"],
  out_for_delivery: ["delivered"],
  delivered: ["return_requested"],
  cancelled: [],
  return_requested: ["returned"],
  returned: [],
};
const fulfilmentStatuses = ["message_prepared", "sent", "accepted", "rejected", "processing", "dispatched", "delivered"];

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

function dateTime(value: string | null) {
  return value ? new Date(value).toLocaleString("en-IN") : "—";
}

export default function OrderDetails({ orderId }: { orderId: string }) {
  const [details, setDetails] = useState<Details | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [transactionReference, setTransactionReference] = useState("");
  const [paymentRemarks, setPaymentRemarks] = useState("");
  const [statusRemarks, setStatusRemarks] = useState("");
  const [notificationSellerId, setNotificationSellerId] = useState("");
  const [notificationLink, setNotificationLink] = useState("");
  const [fulfilmentDrafts, setFulfilmentDrafts] = useState<Record<string, {
    status: string;
    courier: string;
    tracking: string;
    expected: string;
    remarks: string;
  }>>({});

  const fetchDetails = useCallback(async () => {
    const response = await fetch(`/api/admin/orders/${orderId}`, { cache: "no-store" });
    return { response, result: await readApi<Details>(response) };
  }, [orderId]);

  const loadDetails = useCallback(async () => {
    setError("");
    try {
      const { response, result } = await fetchDetails();
      if (!response.ok || !result.success || !result.data) {
        setError(result.message || "Could not load order.");
        return;
      }
      setDetails(result.data);
      setFulfilmentDrafts(Object.fromEntries(result.data.fulfilments.map((fulfilment) => [
        fulfilment.id,
        {
          status: fulfilment.fulfilment_status,
          courier: fulfilment.courier_name ?? "",
          tracking: fulfilment.tracking_number ?? "",
          expected: fulfilment.expected_delivery_at ? fulfilment.expected_delivery_at.slice(0, 10) : "",
          remarks: fulfilment.remarks ?? "",
        },
      ])));
    } catch {
      setError("Could not connect to the order service. Try again.");
    }
  }, [fetchDetails]);

  useEffect(() => {
    let active = true;
    fetchDetails()
      .then(({ response, result }) => {
        if (!active) return;
        if (!response.ok || !result.success || !result.data) {
          setError(result.message || "Could not load order.");
          return;
        }
        setDetails(result.data);
        setFulfilmentDrafts(Object.fromEntries(result.data.fulfilments.map((fulfilment) => [
          fulfilment.id,
          {
            status: fulfilment.fulfilment_status,
            courier: fulfilment.courier_name ?? "",
            tracking: fulfilment.tracking_number ?? "",
            expected: fulfilment.expected_delivery_at ? fulfilment.expected_delivery_at.slice(0, 10) : "",
            remarks: fulfilment.remarks ?? "",
          },
        ])));
        if (result.data.items[0]) setNotificationSellerId(result.data.items[0].seller_id);
      })
      .catch(() => {
        if (active) setError("Could not connect to the order service. Try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [fetchDetails]);

  async function runAction(path: string, body: Record<string, unknown>, successMessage: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch(path, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await readApi(response);
      if (!response.ok || !result.success) {
        setError(result.message || "Could not update order.");
        return false;
      }
      setMessage(successMessage);
      await loadDetails();
      return true;
    } catch {
      setError("Could not connect to the order service. Try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function verifyPayment() {
    if (!details) return;
    const confirmed = window.confirm(
      `Confirm that ₹${Number(details.order.total_amount).toFixed(2)} was received in the merchant UPI account?`,
    );
    if (!confirmed) return;
    const verified = await runAction(
      `/api/admin/orders/${orderId}/payment`,
      { transaction_reference: transactionReference, remarks: paymentRemarks },
      "Payment verified and recorded.",
    );
    if (verified) {
      setTransactionReference("");
      setPaymentRemarks("");
    }
  }

  async function prepareSellerMessage() {
    if (!notificationSellerId) {
      setError("Select the seller to notify.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    setNotificationLink("");
    try {
      const response = await fetch(`/api/admin/orders/${orderId}/seller-notifications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seller_id: notificationSellerId }),
      });
      const result = await readApi<{ whatsapp_url: string }>(response);
      if (!response.ok || !result.success || !result.data) {
        setError(result.message || "Could not prepare seller message.");
        return;
      }
      setNotificationLink(result.data.whatsapp_url);
      setMessage("Message prepared for this seller only. It has not been marked as sent.");
      await loadDetails();
    } catch {
      setError("Could not connect to the order service. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function saveFulfilment(fulfilment: Fulfilment) {
    const draft = fulfilmentDrafts[fulfilment.id];
    if (!draft) return;
    const markedSent = draft.status === "sent" && fulfilment.whatsapp_message_status !== "sent";
    if (markedSent && !window.confirm("Only confirm after you have sent the prepared WhatsApp message to this seller. Mark it as sent now?")) {
      return;
    }
    await runAction(
      `/api/admin/orders/${orderId}/seller-fulfilments/${fulfilment.id}`,
      {
        fulfilment_status: draft.status,
        ...(markedSent ? { whatsapp_message_status: "sent" } : {}),
        courier_name: draft.courier,
        tracking_number: draft.tracking,
        expected_delivery_at: draft.expected ? new Date(`${draft.expected}T12:00:00`).toISOString() : null,
        remarks: draft.remarks,
      },
      "Seller fulfilment updated.",
    );
  }

  if (loading) return <p role="status" className="py-16 text-center text-sm text-gray-600">Loading order details…</p>;
  if (!details) {
    return <section><Link href="/admin/orders" className="text-sm font-medium text-[#6e263c] underline">← Back to orders</Link>{error && <p role="alert" className="mt-6 border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error}</p>}</section>;
  }

  const { order, items, payments, status_history: statusHistory, fulfilments, activity } = details;
  const possibleTransitions = transitions[order.order_status] ?? [];
  const paidPayment = payments.find((payment) => payment.payment_status === "paid");

  return (
    <section>
      <Link href="/admin/orders" className="text-sm font-medium text-[#6e263c] underline underline-offset-4">← Back to orders</Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-[#8b4654]">ORDER DETAILS</p>
          <h1 className="mt-2 font-serif text-3xl text-[#6e263c]">{order.order_number}</h1>
          <p className="mt-2 text-sm text-gray-600">Placed {dateTime(order.created_at)}</p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="bg-[#f9f4ef] px-3 py-2">Order: {label(order.order_status)}</span>
          <span className="bg-[#f9f4ef] px-3 py-2">Payment: {label(order.payment_status)}</span>
        </div>
      </div>
      {message && <p role="status" className="mt-5 border border-green-200 bg-green-50 p-3 text-sm text-green-900">{message}</p>}
      {error && <p role="alert" className="mt-5 border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <section className="border border-[#eee3da] bg-white p-5">
          <h2 className="font-serif text-xl text-[#6e263c]">Customer & delivery</h2>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-xs text-gray-500">Customer</dt><dd className="mt-1 font-medium">{order.customer_name}</dd></div>
            <div><dt className="text-xs text-gray-500">Mobile</dt><dd className="mt-1">{order.customer_mobile}</dd></div>
            <div><dt className="text-xs text-gray-500">Email</dt><dd className="mt-1">{order.customer_email ?? "—"}</dd></div>
            <div><dt className="text-xs text-gray-500">PIN code</dt><dd className="mt-1">{order.pincode}</dd></div>
            <div className="sm:col-span-2"><dt className="text-xs text-gray-500">Shipping address</dt><dd className="mt-1">{[order.shipping_address, order.landmark, order.city, order.state, order.pincode].filter(Boolean).join(", ")}</dd></div>
          </dl>
        </section>
        <section className="border border-[#eee3da] bg-white p-5">
          <h2 className="font-serif text-xl text-[#6e263c]">Order & payment summary</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><dt>Items</dt><dd>{items.reduce((sum, item) => sum + item.quantity, 0)}</dd></div>
            <div className="flex justify-between"><dt>Subtotal</dt><dd>{currency.format(Number(order.subtotal))}</dd></div>
            <div className="flex justify-between"><dt>Discount</dt><dd>−{currency.format(Number(order.discount_amount))}</dd></div>
            <div className="flex justify-between"><dt>Shipping</dt><dd>{currency.format(Number(order.shipping_charge))}</dd></div>
            <div className="flex justify-between border-t border-[#eee3da] pt-3 font-semibold"><dt>Total</dt><dd>{currency.format(Number(order.total_amount))}</dd></div>
            <div className="flex justify-between pt-2"><dt>Method</dt><dd>{label(order.payment_method)}</dd></div>
            <div className="flex justify-between"><dt>Amount received</dt><dd>{paidPayment ? currency.format(Number(paidPayment.amount)) : currency.format(0)}</dd></div>
            {paidPayment && <><div className="flex justify-between"><dt>Transaction reference</dt><dd>{paidPayment.transaction_reference ?? "—"}</dd></div><div className="flex justify-between"><dt>Verified</dt><dd>{dateTime(paidPayment.verified_at)}</dd></div></>}
          </dl>
        </section>
      </div>

      <section className="mt-5 border border-[#eee3da] bg-white p-5">
        <h2 className="font-serif text-xl text-[#6e263c]">Ordered products</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[800px] text-left text-sm">
            <thead className="bg-[#fbf6f0] text-xs text-[#6e263c]"><tr>{["Product", "Seller", "SKU / variant", "Qty", "Unit price", "Total"].map((heading) => <th key={heading} className="px-3 py-3">{heading}</th>)}</tr></thead>
            <tbody>{items.map((item) => <tr key={item.id} className="border-t border-[#eee3da]">
              <td className="px-3 py-3"><div className="flex items-center gap-3">{item.product_image_url && <Image src={item.product_image_url} alt="" width={48} height={64} unoptimized className="h-16 w-12 object-cover" />}<div><p className="font-medium">{item.product_name}</p><p className="mt-1 text-xs text-gray-500">{item.product_code}</p></div></div></td>
              <td className="px-3 py-3">{item.seller?.seller_name ?? "Seller unavailable"}<p className="mt-1 text-xs text-gray-500">{item.seller?.seller_code ?? ""}</p></td>
              <td className="px-3 py-3">{item.sku}<p className="mt-1 text-xs text-gray-500">{item.colour} / {item.size}</p></td>
              <td className="px-3 py-3">{item.quantity}</td><td className="px-3 py-3">{currency.format(Number(item.unit_price))}</td><td className="px-3 py-3 font-medium">{currency.format(Number(item.line_total))}</td>
            </tr>)}</tbody>
          </table>
        </div>
      </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="border border-[#eee3da] bg-white p-5">
          <h2 className="font-serif text-xl text-[#6e263c]">Verify payment</h2>
          {order.payment_status === "paid" ? <p className="mt-3 text-sm text-green-800">Payment is verified. Duplicate confirmation is disabled.</p> : (
            <div className="mt-4 space-y-3">
              <label className="block text-xs font-medium">Transaction reference / UTR (optional)<input value={transactionReference} onChange={(event) => setTransactionReference(event.target.value)} maxLength={200} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
              <label className="block text-xs font-medium">Admin remarks (optional)<textarea value={paymentRemarks} onChange={(event) => setPaymentRemarks(event.target.value)} maxLength={500} rows={2} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
              <button type="button" disabled={busy} onClick={() => void verifyPayment()} className="bg-[#6e263c] px-4 py-2.5 text-xs font-semibold tracking-widest text-white disabled:opacity-50">CONFIRM PAYMENT RECEIVED</button>
              <p className="text-xs text-gray-500">Only confirm after checking the merchant UPI account. Customer submission alone does not confirm payment.</p>
            </div>
          )}
          {payments.map((payment) => <div key={payment.id} className="mt-4 border-t border-[#eee3da] pt-3 text-xs text-gray-600"><p>{label(payment.payment_status)} · {currency.format(Number(payment.amount))} · {dateTime(payment.created_at)}</p>{payment.remarks && <p className="mt-1">{payment.remarks}</p>}</div>)}
        </section>

        <section className="border border-[#eee3da] bg-white p-5">
          <h2 className="font-serif text-xl text-[#6e263c]">Update order status</h2>
          {possibleTransitions.length ? (
            <div className="mt-4 space-y-3">
              <label className="block text-xs font-medium">Status<select id="next-order-status" className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 text-sm"><option value="">Choose next status</option>{possibleTransitions.map((item) => <option key={item} value={item}>{label(item)}</option>)}</select></label>
              <label className="block text-xs font-medium">Admin remarks (optional)<input value={statusRemarks} onChange={(event) => setStatusRemarks(event.target.value)} maxLength={500} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
              <button type="button" disabled={busy} onClick={() => {
                const select = document.getElementById("next-order-status") as HTMLSelectElement | null;
                if (!select?.value) { setError("Choose the next order status."); return; }
                void runAction(`/api/admin/orders/${orderId}/status`, { status: select.value, remarks: statusRemarks }, "Order status updated.");
                setStatusRemarks("");
              }} className="bg-[#6e263c] px-4 py-2.5 text-xs font-semibold tracking-widest text-white disabled:opacity-50">UPDATE STATUS</button>
            </div>
          ) : <p className="mt-3 text-sm text-gray-600">No further order status transitions are available.</p>}
        </section>
      </div>

      <section className="mt-5 border border-[#eee3da] bg-white p-5">
        <h2 className="font-serif text-xl text-[#6e263c]">Seller coordination</h2>
        {items.length > 0 ? (
          <div className="mt-4 flex flex-wrap items-end gap-3">
            <label className="min-w-60 text-xs font-medium">Seller<select value={notificationSellerId} onChange={(event) => setNotificationSellerId(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 text-sm">
              {[...new Map(items.map((item) => [item.seller_id, item.seller])).entries()].map(([sellerId, seller]) => <option key={sellerId} value={sellerId}>{seller?.seller_name ?? "Seller unavailable"}{seller ? ` (${seller.seller_code})` : ""}</option>)}
            </select></label>
            <button type="button" disabled={busy} onClick={() => void prepareSellerMessage()} className="border border-[#6e263c] px-4 py-2.5 text-xs font-semibold tracking-widest text-[#6e263c] disabled:opacity-50">PREPARE SELLER WHATSAPP</button>
            {notificationLink && <a href={notificationLink} target="_blank" rel="noopener noreferrer" className="bg-[#1f7a43] px-4 py-2.5 text-xs font-semibold tracking-widest text-white">OPEN WHATSAPP</a>}
          </div>
        ) : <p className="mt-3 text-sm text-gray-600">No seller items are attached to this order.</p>}
        <div className="mt-5 space-y-4">
          {fulfilments.map((fulfilment) => {
            const draft = fulfilmentDrafts[fulfilment.id];
            if (!draft) return null;
            return <article key={fulfilment.id} className="border border-[#eee3da] bg-[#fffdf9] p-4">
              <div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold text-[#6e263c]">{fulfilment.seller?.seller_name ?? "Seller"} · {fulfilment.seller?.seller_code ?? ""}</h3><span className="text-xs text-gray-600">Notification: {label(fulfilment.whatsapp_message_status)}</span></div>
              <p className="mt-2 text-xs text-gray-600">{fulfilment.items.map((entry) => `${entry.quantity} item${entry.quantity === 1 ? "" : "s"}`).join(", ")}</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="text-xs font-medium">Fulfilment status<select value={draft.status} onChange={(event) => setFulfilmentDrafts((current) => ({ ...current, [fulfilment.id]: { ...draft, status: event.target.value } }))} className="mt-1 w-full border border-[#e5d8cf] bg-white px-2 py-2 text-sm"><option value="not_sent">Not sent</option>{fulfilmentStatuses.map((item) => <option key={item} value={item}>{label(item)}</option>)}</select></label>
                <label className="text-xs font-medium">Courier<input value={draft.courier} onChange={(event) => setFulfilmentDrafts((current) => ({ ...current, [fulfilment.id]: { ...draft, courier: event.target.value } }))} maxLength={120} className="mt-1 w-full border border-[#e5d8cf] px-2 py-2 text-sm" /></label>
                <label className="text-xs font-medium">Tracking / AWB<input value={draft.tracking} onChange={(event) => setFulfilmentDrafts((current) => ({ ...current, [fulfilment.id]: { ...draft, tracking: event.target.value } }))} maxLength={120} className="mt-1 w-full border border-[#e5d8cf] px-2 py-2 text-sm" /></label>
                <label className="text-xs font-medium">Expected delivery<input type="date" value={draft.expected} onChange={(event) => setFulfilmentDrafts((current) => ({ ...current, [fulfilment.id]: { ...draft, expected: event.target.value } }))} className="mt-1 w-full border border-[#e5d8cf] px-2 py-2 text-sm" /></label>
                <label className="text-xs font-medium sm:col-span-2 lg:col-span-3">Remarks<input value={draft.remarks} onChange={(event) => setFulfilmentDrafts((current) => ({ ...current, [fulfilment.id]: { ...draft, remarks: event.target.value } }))} maxLength={1000} className="mt-1 w-full border border-[#e5d8cf] px-2 py-2 text-sm" /></label>
                <button type="button" disabled={busy} onClick={() => void saveFulfilment(fulfilment)} className="self-end bg-[#6e263c] px-4 py-2.5 text-xs font-semibold tracking-widest text-white disabled:opacity-50">SAVE FULFILMENT</button>
              </div>
            </article>;
          })}
        </div>
      </section>

      <section className="mt-5 border border-[#eee3da] bg-white p-5">
        <h2 className="font-serif text-xl text-[#6e263c]">Order activity timeline</h2>
        {activity.length === 0 && statusHistory.length === 0 ? <p className="mt-3 text-sm text-gray-600">No activity has been recorded yet.</p> : (
          <ol className="mt-4 space-y-4 border-l border-[#e5d8cf] pl-5">
            {[...activity.map((event) => ({ ...event, key: `activity-${event.id}` })), ...statusHistory.map((event) => ({
              id: event.id,
              event_type: "order_status_changed",
              description: `Order status changed from ${event.previous_status ?? "—"} to ${event.new_status}.${event.remarks ? ` ${event.remarks}` : ""}`,
              created_at: event.created_at,
              actor_type: "admin",
              key: `status-${event.id}`,
            }))].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).map((event) => (
              <li key={event.key} className="relative text-sm"><span className="absolute -left-[1.55rem] top-1.5 h-2 w-2 rounded-full bg-[#8b4654]" /><p>{event.description}</p><p className="mt-1 text-xs text-gray-500">{dateTime(event.created_at)} · {label(event.actor_type)}</p></li>
            ))}
          </ol>
        )}
      </section>
    </section>
  );
}
