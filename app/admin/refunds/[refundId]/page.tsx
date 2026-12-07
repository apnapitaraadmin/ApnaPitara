import Link from "next/link";
import { getRefundById } from "@/lib/return-admin";

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

export default async function RefundDetailPage({ params }: { params: Promise<{ refundId: string }> }) {
  const { refundId } = await params;
  const item = getRefundById(refundId);

  if (!item) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-12 text-sm text-gray-700">
        <p className="text-red-700">Refund record not found.</p>
        <Link href="/admin/refunds" className="mt-4 inline-block text-[#6e263c] underline">Back to refunds</Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-[#8b4654]">REFUND RECORD</p>
          <h1 className="mt-2 font-serif text-3xl text-[#6e263c]">{item.refund_number}</h1>
        </div>
        <Link href="/admin/refunds" className="border border-[#e5d8cf] px-4 py-2 text-sm text-[#6e263c] hover:bg-[#f9f4ef]">Back to list</Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <article className="border border-[#eee3da] bg-white p-5">
          <h2 className="font-medium text-[#6e263c]">Refund details</h2>
          <dl className="mt-4 grid gap-3 text-sm text-gray-700">
            <div className="flex justify-between gap-4"><dt>Order</dt><dd>{item.order_number}</dd></div>
            <div className="flex justify-between gap-4"><dt>Customer</dt><dd>{item.customer_name}</dd></div>
            <div className="flex justify-between gap-4"><dt>Method</dt><dd>{item.refund_method}</dd></div>
            <div className="flex justify-between gap-4"><dt>Status</dt><dd>{item.refund_status}</dd></div>
            <div className="flex justify-between gap-4"><dt>Final refund amount</dt><dd>{currency.format(item.final_refund_amount)}</dd></div>
            <div className="flex justify-between gap-4"><dt>Transaction reference</dt><dd>{item.transaction_reference ?? "Pending"}</dd></div>
          </dl>
        </article>
      </div>
    </main>
  );
}
