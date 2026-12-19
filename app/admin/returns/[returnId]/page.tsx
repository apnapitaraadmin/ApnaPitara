import Link from "next/link";
import { getReturnRequestById } from "@/lib/return-admin";

const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

export default async function ReturnDetailPage({ params }: { params: Promise<{ returnId: string }> }) {
  const { returnId } = await params;
  const item = getReturnRequestById(returnId);

  if (!item) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-12 text-sm text-gray-700">
        <p className="text-red-700">Return request not found.</p>
        <Link href="/admin/returns" className="mt-4 inline-block text-[#6e263c] underline">Back to returns</Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-[#8b4654]">RETURN REQUEST</p>
          <h1 className="mt-2 font-serif text-3xl text-[#6e263c]">{item.return_number}</h1>
        </div>
        <Link href="/admin/returns" className="border border-[#e5d8cf] px-4 py-2 text-sm text-[#6e263c] hover:bg-[#f9f4ef]">Back to list</Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <article className="border border-[#eee3da] bg-white p-5">
          <h2 className="font-medium text-[#6e263c]">Summary</h2>
          <dl className="mt-4 grid gap-3 text-sm text-gray-700">
            <div className="flex justify-between gap-4"><dt>Order</dt><dd>{item.order_number}</dd></div>
            <div className="flex justify-between gap-4"><dt>Customer</dt><dd>{item.customer_name}</dd></div>
            <div className="flex justify-between gap-4"><dt>Return status</dt><dd>{item.return_status}</dd></div>
            <div className="flex justify-between gap-4"><dt>Refund status</dt><dd>{item.refund_status}</dd></div>
            <div className="flex justify-between gap-4"><dt>Requested quantity</dt><dd>{item.requested_quantity}</dd></div>
            <div className="flex justify-between gap-4"><dt>Approved quantity</dt><dd>{item.approved_quantity}</dd></div>
            <div className="flex justify-between gap-4"><dt>Refund amount</dt><dd>{currency.format(item.approved_refund_amount || item.refund_amount)}</dd></div>
          </dl>
        </article>

        <article className="border border-[#eee3da] bg-white p-5">
          <h2 className="font-medium text-[#6e263c]">Product</h2>
          <dl className="mt-4 grid gap-3 text-sm text-gray-700">
            <div className="flex justify-between gap-4"><dt>Product</dt><dd>{item.product_name}</dd></div>
            <div className="flex justify-between gap-4"><dt>SKU</dt><dd>{item.sku_snapshot}</dd></div>
            <div className="flex justify-between gap-4"><dt>Colour</dt><dd>{item.colour_snapshot}</dd></div>
            <div className="flex justify-between gap-4"><dt>Size</dt><dd>{item.size_snapshot}</dd></div>
            <div className="flex justify-between gap-4"><dt>Seller</dt><dd>{item.seller_name}</dd></div>
            <div className="flex justify-between gap-4"><dt>Reason</dt><dd>{item.return_reason}</dd></div>
          </dl>
        </article>
      </div>
    </main>
  );
}
