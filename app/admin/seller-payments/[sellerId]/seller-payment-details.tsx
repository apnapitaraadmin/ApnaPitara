"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

type Summary = {
  seller_id: string;
  seller_code: string;
  seller_name: string;
  mobile_number: string | null;
  email: string | null;
  address?: string | null;
  seller_status?: string;
  total_orders: number;
  total_products_sold: number;
  total_payable: number;
  total_paid: number;
  outstanding_balance: number;
  unsettled_orders: number;
  last_payment_date: string | null;
};
type Payable = {
  id: string;
  order_id: string;
  order_number: string;
  order_created_at: string;
  total_payable: number;
  amount_paid: number;
  outstanding_amount: number;
  settlement_status: string;
  reconciliation_note: string;
  is_on_hold: boolean;
  hold_reason: string | null;
  items: { id: string; product_name: string; sku: string; colour: string; size: string; quantity: number; unit_price: number; line_total: number }[];
};
type Payment = {
  id: string;
  payment_reference: string;
  payment_amount: number;
  payment_date: string;
  payment_mode: string;
  transaction_reference: string | null;
  payment_status: string;
  created_at: string;
};
type OrderCandidate = { id: string; order_number: string; created_at: string };
type ApiResult<T> = { success: boolean; message: string; data?: T };
type DetailData = { seller: Summary; recent_payments: Payment[]; activity: { id: string; event_type: string; description: string; created_at: string }[] };

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});
const paymentModes = [
  ["upi", "UPI"],
  ["bank_transfer", "Bank transfer"],
  ["neft", "NEFT"],
  ["imps", "IMPS"],
  ["cash", "Cash"],
  ["other", "Other"],
];

function localDateValue() {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

async function readApi<T>(response: Response): Promise<ApiResult<T>> {
  try {
    return await response.json() as ApiResult<T>;
  } catch {
    return { success: false, message: "The server returned an invalid response." };
  }
}

async function fetchSellerData(sellerId: string, page: number) {
  const [detailResponse, ordersResponse, historyResponse] = await Promise.all([
    fetch(`/api/admin/seller-payments/sellers/${sellerId}`, { cache: "no-store" }),
    fetch(`/api/admin/seller-payments/sellers/${sellerId}/orders?page=${page}`, { cache: "no-store" }),
    fetch(`/api/admin/seller-payments/transactions?seller_id=${sellerId}&page=1`, { cache: "no-store" }),
  ]);
  const [detailResult, ordersResult, historyResult] = await Promise.all([
    readApi<DetailData>(detailResponse),
    readApi<{ orders: Payable[]; total: number; page: number }>(ordersResponse),
    readApi<{ payments: Payment[] }>(historyResponse),
  ]);
  if (!detailResponse.ok || !detailResult.success || !detailResult.data) {
    return { ok: false as const, error: detailResult.message || "Could not load seller details." };
  }
  if (!ordersResponse.ok || !ordersResult.success || !ordersResult.data) {
    return { ok: false as const, error: ordersResult.message || "Could not load seller order balances." };
  }
  if (!historyResponse.ok || !historyResult.success || !historyResult.data) {
    return { ok: false as const, error: historyResult.message || "Could not load payment history." };
  }
  return {
    ok: true as const,
    detail: detailResult.data,
    orders: ordersResult.data,
    payments: historyResult.data.payments,
  };
}

export default function SellerPaymentDetails({ sellerId }: { sellerId: string }) {
  const [detail, setDetail] = useState<DetailData | null>(null);
  const [payables, setPayables] = useState<Payable[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [payablePage, setPayablePage] = useState(1);
  const [payableTotal, setPayableTotal] = useState(0);
  const [reconcileOpen, setReconcileOpen] = useState(false);
  const [reconcileOrders, setReconcileOrders] = useState<OrderCandidate[]>([]);
  const [reconcilePage, setReconcilePage] = useState(1);
  const [reconcileTotal, setReconcileTotal] = useState(0);
  const [reconcileOrderId, setReconcileOrderId] = useState("");
  const [reconcileAmount, setReconcileAmount] = useState("");
  const [reconcileNote, setReconcileNote] = useState("");
  const [reconcileBusy, setReconcileBusy] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [paymentDate, setPaymentDate] = useState(localDateValue);
  const [paymentMode, setPaymentMode] = useState("upi");
  const [transactionReference, setTransactionReference] = useState("");
  const [paymentRemarks, setPaymentRemarks] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [expenseOrderId, setExpenseOrderId] = useState("");
  const [expenseType, setExpenseType] = useState("shipping");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseRemarks, setExpenseRemarks] = useState("");

  const loadData = useCallback(async (page = 1) => {
    setLoading(true);
    setError("");
    try {
      const result = await fetchSellerData(sellerId, page);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setDetail(result.detail);
      setPayables(result.orders.orders);
      setPayableTotal(result.orders.total);
      setPayablePage(result.orders.page);
      setPayments(result.payments);
    } catch {
      setError("Could not connect to seller payment details.");
    } finally {
      setLoading(false);
    }
  }, [sellerId]);

  useEffect(() => {
    let active = true;
    fetchSellerData(sellerId, 1)
      .then((result) => {
        if (!active) return;
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setDetail(result.detail);
        setPayables(result.orders.orders);
        setPayableTotal(result.orders.total);
        setPayablePage(result.orders.page);
        setPayments(result.payments);
      })
      .catch(() => {
        if (active) setError("Could not connect to seller payment details.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [sellerId]);

  async function loadReconcileOrders(page: number) {
    setError("");
    try {
      const response = await fetch(`/api/admin/seller-payments/sellers/${sellerId}/unreconciled-orders?page=${page}`, { cache: "no-store" });
      const result = await readApi<{ orders: OrderCandidate[]; total: number }>(response);
      if (!response.ok || !result.success || !result.data) {
        setError(result.message || "Could not load orders to reconcile.");
        return;
      }
      setReconcileOrders(result.data.orders);
      setReconcileTotal(result.data.total);
      setReconcilePage(page);
      setReconcileOrderId(result.data.orders[0]?.id ?? "");
    } catch {
      setError("Could not connect to seller reconciliation.");
    }
  }

  async function openReconciliation() {
    setReconcileOpen(true);
    await loadReconcileOrders(1);
  }

  async function submitReconciliation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReconcileBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/seller-payments/payables", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          seller_id: sellerId,
          order_id: reconcileOrderId,
          payable_amount: Number(reconcileAmount),
          reconciliation_note: reconcileNote,
        }),
      });
      const result = await readApi<{ payable_id: string }>(response);
      if (!response.ok || !result.success) {
        setError(result.message || "Could not reconcile this payable.");
        return;
      }
      setReconcileOpen(false);
      setReconcileAmount("");
      setReconcileNote("");
      setNotice("Verified seller payable reconciled successfully.");
      await loadData();
    } catch {
      setError("Could not connect to seller payments. Try again.");
    } finally {
      setReconcileBusy(false);
    }
  }

  const selectedAllocations = useMemo(() => payables.flatMap((payable) => {
    const amount = Number(amounts[payable.id] ?? 0);
    return amount > 0 ? [{ seller_order_payable_id: payable.id, allocated_amount: amount }] : [];
  }), [amounts, payables]);
  const paymentAmount = selectedAllocations.reduce((total, allocation) => total + allocation.allocated_amount, 0);

  function openPaymentForm() {
    setAmounts({});
    setPaymentDate(localDateValue());
    setPaymentMode("upi");
    setTransactionReference("");
    setPaymentRemarks("");
    setProofFile(null);
    setIdempotencyKey(crypto.randomUUID());
    setPaymentOpen(true);
    setError("");
    setNotice("");
  }

  async function submitPayment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!idempotencyKey || !selectedAllocations.length || paymentAmount <= 0) {
      setError("Enter one or more valid order allocations before recording payment.");
      return;
    }
    setPaymentBusy(true);
    setError("");
    setNotice("");
    try {
      let proofPath: string | null = null;
      if (proofFile) {
        const formData = new FormData();
        formData.set("seller_id", sellerId);
        formData.set("idempotency_key", idempotencyKey);
        formData.set("file", proofFile);
        const uploadResponse = await fetch("/api/admin/seller-payments/proofs", { method: "POST", body: formData });
        const uploadResult = await readApi<{ payment_proof_path: string }>(uploadResponse);
        if (!uploadResponse.ok || !uploadResult.success || !uploadResult.data) {
          setError(uploadResult.message || "Could not upload payment proof.");
          return;
        }
        proofPath = uploadResult.data.payment_proof_path;
      }

      const response = await fetch("/api/admin/seller-payments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          seller_id: sellerId,
          payment_amount: Number(paymentAmount.toFixed(2)),
          payment_date: paymentDate,
          payment_mode: paymentMode,
          transaction_reference: transactionReference,
          payment_proof_path: proofPath,
          idempotency_key: idempotencyKey,
          remarks: paymentRemarks,
          allocations: selectedAllocations,
        }),
      });
      const result = await readApi(response);
      if (!response.ok || !result.success) {
        setError(result.message || "Could not record seller payment.");
        return;
      }
      setPaymentOpen(false);
      setNotice("Seller payment recorded and allocated successfully.");
      await loadData(payablePage);
    } catch {
      setError("Could not connect to seller payments. Retry using the same payment form.");
    } finally {
      setPaymentBusy(false);
    }
  }

  async function recordExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/seller-payments/expenses", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          order_id: expenseOrderId,
          seller_id: sellerId,
          expense_type: expenseType,
          amount: Number(expenseAmount),
          remarks: expenseRemarks,
        }),
      });
      const result = await readApi(response);
      if (!response.ok || !result.success) {
        setError(result.message || "Could not record seller expense.");
        return;
      }
      setExpenseAmount("");
      setExpenseRemarks("");
      setNotice("Expense recorded successfully.");
    } catch {
      setError("Could not connect to expense recording.");
    }
  }

  async function updateHold(payable: Payable) {
    const isOnHold = !payable.is_on_hold;
    const reason = window.prompt(isOnHold ? "Reason for placing this payable on hold:" : "Optional release note:");
    if (reason === null || (isOnHold && !reason.trim())) return;
    setError("");
    try {
      const response = await fetch(`/api/admin/seller-payments/payables/${payable.id}/hold`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ is_on_hold: isOnHold, reason }),
      });
      const result = await readApi(response);
      if (!response.ok || !result.success) {
        setError(result.message || "Could not update payable hold.");
        return;
      }
      setNotice(isOnHold ? "Payable placed on hold." : "Payable hold released.");
      await loadData(payablePage);
    } catch {
      setError("Could not connect to payable hold management.");
    }
  }

  async function adjustPayable(payable: Payable) {
    const adjustmentType = window.prompt("Enter 'debit' to increase or 'credit' to decrease the payable:");
    if (adjustmentType !== "debit" && adjustmentType !== "credit") return;
    const amountText = window.prompt("Adjustment amount (₹):");
    if (!amountText || !/^\d{1,12}(?:\.\d{1,2})?$/.test(amountText) || Number(amountText) <= 0) {
      setError("Enter a positive adjustment amount with up to two decimal places.");
      return;
    }
    const reason = window.prompt("Reason for this adjustment:");
    if (!reason?.trim()) return;
    try {
      const response = await fetch(`/api/admin/seller-payments/payables/${payable.id}/adjustments`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ adjustment_type: adjustmentType, amount: Number(amountText), reason }),
      });
      const result = await readApi(response);
      if (!response.ok || !result.success) {
        setError(result.message || "Could not adjust seller payable.");
        return;
      }
      setNotice("Payable adjustment recorded with an audit trail.");
      await loadData(payablePage);
    } catch {
      setError("Could not connect to payable adjustments.");
    }
  }

  function openOrderPayment(payable: Payable) {
    setAmounts({ [payable.id]: String(payable.outstanding_amount) });
    setPaymentDate(localDateValue());
    setPaymentMode("upi");
    setTransactionReference("");
    setPaymentRemarks("");
    setProofFile(null);
    setIdempotencyKey(crypto.randomUUID());
    setPaymentOpen(true);
    setError("");
    setNotice("");
  }

  if (loading && !detail) return <p role="status" className="text-sm text-gray-600">Loading seller financial details…</p>;
  if (!detail) {
    return <section><Link href="/admin/seller-payments" className="text-sm text-[#6e263c] underline">← Seller payments</Link><p role="alert" className="mt-5 border border-red-200 bg-red-50 p-4 text-sm text-red-800">{error || "Seller details are unavailable."}</p></section>;
  }

  const seller = detail.seller;
  const cards = [
    ["Total orders", String(seller.total_orders)],
    ["Products sold (delivered)", String(seller.total_products_sold)],
    ["Seller payable", currency.format(Number(seller.total_payable))],
    ["Paid", currency.format(Number(seller.total_paid))],
    ["Outstanding", currency.format(Number(seller.outstanding_balance))],
    ["Unsettled orders", String(seller.unsettled_orders)],
    ["Last payment", seller.last_payment_date ?? "—"],
  ];

  return (
    <section>
      <Link href="/admin/seller-payments" className="text-sm font-medium text-[#6e263c] underline underline-offset-4">← Seller payment dashboard</Link>
      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-[#8b4654]">{seller.seller_code}</p>
          <h1 className="mt-2 font-serif text-3xl text-[#6e263c] sm:text-4xl">{seller.seller_name}</h1>
          <p className="mt-2 text-sm text-gray-600">{seller.mobile_number ?? "No mobile"} · {seller.email ?? "No email"} · {seller.address ?? "No address"} · {seller.seller_status ?? "Status unavailable"}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void openReconciliation()} className="border border-[#6e263c] px-4 py-2.5 text-sm font-medium text-[#6e263c] hover:bg-[#f9f4ef]">Reconcile order</button>
          <button type="button" disabled={!payables.some((item) => item.outstanding_amount > 0 && !item.is_on_hold)} onClick={openPaymentForm} className="bg-[#6e263c] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#531b2d] disabled:opacity-40">Make payment</button>
        </div>
      </div>

      {error && <p role="alert" className="mt-5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="mt-5 border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">{notice}</p>}

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map(([label, value]) => <article key={label} className="border border-[#eee3da] bg-white p-4"><p className="text-xs text-gray-500">{label}</p><p className="mt-2 font-serif text-2xl text-[#6e263c]">{value}</p></article>)}
      </div>

      {reconcileOpen && (
        <form onSubmit={submitReconciliation} className="mt-6 border border-[#e5d8cf] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-2xl text-[#6e263c]">Reconcile seller payable</h2>
            <button type="button" onClick={() => setReconcileOpen(false)} className="text-sm text-[#6e263c] underline">Close</button>
          </div>
          <p className="mt-2 text-sm leading-6 text-amber-900">Enter the verified seller-agreed amount for this order. The customer selling price shown in the order is not the seller payable. This action is recorded in the audit history.</p>
          {reconcileOrders.length ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-medium sm:col-span-2">Unreconciled order
                <select required value={reconcileOrderId} onChange={(event) => setReconcileOrderId(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 text-sm">
                  {reconcileOrders.map((order) => <option key={order.id} value={order.id}>{order.order_number} · {new Date(order.created_at).toLocaleDateString("en-IN")}</option>)}
                </select>
                <span className="mt-1 block text-xs text-gray-500">{reconcileTotal} unreconciled order(s); page {reconcilePage}</span>
              </label>
              <label className="text-xs font-medium">Verified seller payable (₹)
                <input required type="number" min="0.01" step="0.01" value={reconcileAmount} onChange={(event) => setReconcileAmount(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" />
              </label>
              <label className="text-xs font-medium">Reconciliation source / note
                <input required minLength={1} maxLength={1000} value={reconcileNote} onChange={(event) => setReconcileNote(event.target.value)} placeholder="e.g. seller invoice or agreed order quote" className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" />
              </label>
              <div className="flex items-center justify-between sm:col-span-2">
                <div className="flex gap-2">
                  <button type="button" disabled={reconcilePage <= 1} onClick={() => void loadReconcileOrders(reconcilePage - 1)} className="border border-[#e5d8cf] px-3 py-2 text-xs text-[#6e263c] disabled:opacity-40">Previous</button>
                  <button type="button" disabled={reconcilePage * 25 >= reconcileTotal} onClick={() => void loadReconcileOrders(reconcilePage + 1)} className="border border-[#e5d8cf] px-3 py-2 text-xs text-[#6e263c] disabled:opacity-40">Next</button>
                </div>
                <button type="submit" disabled={reconcileBusy || !reconcileOrderId} className="bg-[#6e263c] px-5 py-2.5 text-xs font-semibold tracking-widest text-white disabled:opacity-40">{reconcileBusy ? "SAVING…" : "SAVE RECONCILIATION"}</button>
              </div>
            </div>
          ) : <p className="mt-4 text-sm text-gray-600">No unreconciled orders were found for this seller.</p>}
        </form>
      )}

      {paymentOpen && (
        <form onSubmit={submitPayment} className="mt-6 border border-[#e5d8cf] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-serif text-2xl text-[#6e263c]">Record seller payment</h2>
            <button type="button" onClick={() => setPaymentOpen(false)} className="text-sm text-[#6e263c] underline">Close</button>
          </div>
          <p className="mt-2 text-sm text-gray-600">Allocate the full payment across one or more outstanding orders. Total allocation: <strong>{currency.format(paymentAmount)}</strong></p>
          <div className="mt-4 overflow-x-auto border border-[#eee3da]">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="bg-[#fbf6f0] text-xs text-[#6e263c]"><tr>{["Order", "Outstanding", "Allocate (₹)"].map((item) => <th key={item} className="px-3 py-2">{item}</th>)}</tr></thead>
              <tbody>
                {payables.filter((item) => item.outstanding_amount > 0 && !item.is_on_hold).map((payable) => (
                  <tr key={payable.id} className="border-t border-[#eee3da]">
                    <td className="px-3 py-2">{payable.order_number}</td>
                    <td className="px-3 py-2">{currency.format(Number(payable.outstanding_amount))}</td>
                    <td className="px-3 py-2"><input type="number" min="0" max={payable.outstanding_amount} step="0.01" value={amounts[payable.id] ?? ""} onChange={(event) => setAmounts((current) => ({ ...current, [payable.id]: event.target.value }))} className="w-40 border border-[#e5d8cf] px-2 py-1.5" aria-label={`Allocation for ${payable.order_number}`} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-xs font-medium">Payment date<input required type="date" value={paymentDate} onChange={(event) => setPaymentDate(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
            <label className="text-xs font-medium">Payment mode<select value={paymentMode} onChange={(event) => setPaymentMode(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 text-sm">{paymentModes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className="text-xs font-medium">Transaction reference<input maxLength={200} value={transactionReference} onChange={(event) => setTransactionReference(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
            <label className="text-xs font-medium">Payment proof (optional)<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(event) => setProofFile(event.target.files?.[0] ?? null)} className="mt-1 block w-full text-sm" /><span className="mt-1 block text-xs text-gray-500">JPG, PNG, WebP or PDF up to 8 MB</span></label>
            <label className="text-xs font-medium sm:col-span-2">Remarks<textarea maxLength={1000} rows={2} value={paymentRemarks} onChange={(event) => setPaymentRemarks(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
            <div className="flex items-end justify-between gap-3 sm:col-span-2 lg:col-span-3">
              <p className="text-xs text-gray-500">Submission key is retained for retries to prevent duplicate payments.</p>
              <button type="submit" disabled={paymentBusy || paymentAmount <= 0} className="bg-[#6e263c] px-5 py-2.5 text-xs font-semibold tracking-widest text-white disabled:opacity-40">{paymentBusy ? "RECORDING…" : `RECORD ${currency.format(paymentAmount)}`}</button>
            </div>
          </div>
        </form>
      )}

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl text-[#6e263c]">Order-wise seller payables</h2>
        <span className="text-sm text-gray-500">{payableTotal} reconciled order(s)</span>
      </div>
      <div className="mt-3 space-y-3">
        {payables.length ? payables.map((payable) => (
          <article key={payable.id} className="border border-[#eee3da] bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-medium text-[#6e263c]">{payable.order_number}</p>
                <p className="mt-1 text-xs text-gray-500">{new Date(payable.order_created_at).toLocaleDateString("en-IN")} · {payable.reconciliation_note}</p>
              </div>
              <div className="grid grid-cols-3 gap-3 text-right text-sm">
                <div><p className="text-xs text-gray-500">Payable</p><p className="mt-1 font-medium">{currency.format(Number(payable.total_payable))}</p></div>
                <div><p className="text-xs text-gray-500">Paid</p><p className="mt-1">{currency.format(Number(payable.amount_paid))}</p></div>
                <div><p className="text-xs text-gray-500">Outstanding</p><p className="mt-1 font-semibold">{currency.format(Number(payable.outstanding_amount))}</p></div>
              </div>
            </div>
            {payable.items.length > 0 && <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[600px] text-left text-xs"><thead className="text-gray-500"><tr>{["Product", "SKU / variant", "Qty", "Customer unit price", "Customer line total"].map((heading) => <th key={heading} className="px-2 py-2">{heading}</th>)}</tr></thead><tbody>{payable.items.map((item) => <tr key={item.id} className="border-t border-[#f1e9e3]"><td className="px-2 py-2">{item.product_name}</td><td className="px-2 py-2">{item.sku} · {item.colour} / {item.size}</td><td className="px-2 py-2">{item.quantity}</td><td className="px-2 py-2">{currency.format(Number(item.unit_price))}</td><td className="px-2 py-2">{currency.format(Number(item.line_total))}</td></tr>)}</tbody></table><p className="mt-1 text-xs text-amber-800">Customer prices shown for reference only; seller payable is independently reconciled.</p></div>}
            <div className="mt-3 flex flex-wrap gap-2 border-t border-[#f1e9e3] pt-3">
              <span className="mr-auto text-xs font-medium capitalize text-gray-600">{payable.settlement_status.replaceAll("_", " ")}{payable.hold_reason ? ` · ${payable.hold_reason}` : ""}</span>
              <button type="button" onClick={() => void updateHold(payable)} className="border border-[#e5d8cf] px-3 py-1.5 text-xs text-[#6e263c]">{payable.is_on_hold ? "Release hold" : "Place on hold"}</button>
              <button type="button" onClick={() => void adjustPayable(payable)} className="border border-[#e5d8cf] px-3 py-1.5 text-xs text-[#6e263c]">Adjust payable</button>
              {payable.outstanding_amount > 0 && <button type="button" disabled={payable.is_on_hold} onClick={() => openOrderPayment(payable)} className="border border-[#6e263c] px-3 py-1.5 text-xs text-[#6e263c] disabled:opacity-40">Pay this order</button>}
              <button type="button" onClick={() => { setExpenseOrderId(payable.order_id); document.getElementById("seller-expense-form")?.scrollIntoView({ behavior: "smooth" }); }} className="border border-[#e5d8cf] px-3 py-1.5 text-xs text-[#6e263c]">Add expense</button>
            </div>
          </article>
        )) : <p className="border border-[#eee3da] bg-white px-4 py-8 text-center text-sm text-gray-500">{loading ? "Loading orders…" : "No seller order payables have been reconciled yet."}</p>}
      </div>
      <div className="mt-4 flex justify-end gap-2 text-sm">
        <button type="button" disabled={loading || payablePage <= 1} onClick={() => void loadData(payablePage - 1)} className="border border-[#e5d8cf] px-4 py-2 text-[#6e263c] disabled:opacity-40">Previous</button>
        <button type="button" disabled={loading || payablePage * 25 >= payableTotal} onClick={() => void loadData(payablePage + 1)} className="border border-[#e5d8cf] px-4 py-2 text-[#6e263c] disabled:opacity-40">Next</button>
      </div>

      <form id="seller-expense-form" onSubmit={(event) => void recordExpense(event)} className="mt-8 border border-[#eee3da] bg-white p-5">
        <h2 className="font-serif text-2xl text-[#6e263c]">Record shipping / packaging expense</h2>
        <p className="mt-1 text-sm text-gray-600">Expenses are recorded separately from seller payable and do not change payment balances.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-medium">Order<select required value={expenseOrderId} onChange={(event) => setExpenseOrderId(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 text-sm"><option value="">Select an order</option>{payables.map((payable) => <option key={payable.order_id} value={payable.order_id}>{payable.order_number}</option>)}</select></label>
          <label className="text-xs font-medium">Expense type<select value={expenseType} onChange={(event) => setExpenseType(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 text-sm"><option value="shipping">Shipping</option><option value="packaging">Packaging</option><option value="other">Other</option></select></label>
          <label className="text-xs font-medium">Actual amount (₹)<input required type="number" min="0.01" step="0.01" value={expenseAmount} onChange={(event) => setExpenseAmount(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
          <label className="text-xs font-medium">Remarks<input required maxLength={1000} value={expenseRemarks} onChange={(event) => setExpenseRemarks(event.target.value)} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 text-sm" /></label>
          <div className="lg:col-span-4"><button type="submit" className="bg-[#6e263c] px-5 py-2.5 text-xs font-semibold tracking-widest text-white">RECORD EXPENSE</button></div>
        </div>
      </form>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif text-2xl text-[#6e263c]">Payment history</h2>
        <Link href="/admin/seller-payments/transactions" className="text-sm font-medium text-[#6e263c] underline underline-offset-4">View all transactions</Link>
      </div>
      <div className="mt-3 overflow-x-auto border border-[#eee3da] bg-white">
        <table className="w-full min-w-[700px] text-left text-sm">
          <thead className="bg-[#fbf6f0] text-xs text-[#6e263c]"><tr>{["Payment ID", "Date", "Amount", "Mode", "Transaction reference", "Status"].map((item) => <th key={item} className="px-4 py-3">{item}</th>)}</tr></thead>
          <tbody>{payments.length ? payments.map((payment) => <tr key={payment.id} className="border-t border-[#eee3da]"><td className="px-4 py-3"><Link href={`/admin/seller-payments/transactions/${payment.id}`} className="font-medium text-[#6e263c] underline">{payment.payment_reference}</Link></td><td className="px-4 py-3">{payment.payment_date}</td><td className="px-4 py-3">{currency.format(Number(payment.payment_amount))}</td><td className="px-4 py-3 capitalize">{payment.payment_mode.replaceAll("_", " ")}</td><td className="px-4 py-3">{payment.transaction_reference ?? "—"}</td><td className="px-4 py-3 capitalize">{payment.payment_status}</td></tr>) : <tr><td colSpan={6} className="px-4 py-8 text-center text-sm text-gray-500">No seller payments recorded.</td></tr>}</tbody>
        </table>
      </div>
      <div className="mt-8">
        <h2 className="font-serif text-2xl text-[#6e263c]">Financial activity</h2>
        <ol className="mt-3 space-y-2 border-l border-[#e5d8cf] pl-4">{detail.activity.map((item) => <li key={item.id} className="text-sm"><p>{item.description}</p><time className="text-xs text-gray-500">{new Date(item.created_at).toLocaleString("en-IN")}</time></li>)}</ol>
      </div>
    </section>
  );
}
