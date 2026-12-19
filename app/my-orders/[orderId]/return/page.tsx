"use client";

import { useState, type FormEvent } from "react";

export default function CustomerReturnRequestPage({ params }: { params: { orderId: string } }) {
  const [submitted, setSubmitted] = useState(false);
  const [message, setMessage] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const payload = {
      order_number: String(formData.get("order_number") ?? "AP-1001"),
      customer_name: String(formData.get("customer_name") ?? "Customer"),
      customer_mobile: String(formData.get("customer_mobile") ?? "9999999999"),
      customer_email: String(formData.get("customer_email") ?? "customer@example.com"),
      seller_id: String(formData.get("seller_id") ?? "seller-1"),
      seller_name: String(formData.get("seller_name") ?? "Sample seller"),
      seller_code: String(formData.get("seller_code") ?? "SELL-1"),
      product_name: String(formData.get("product_name") ?? "Sample product"),
      sku: String(formData.get("sku") ?? "SKU-0001"),
      colour: String(formData.get("colour") ?? "Red"),
      size: String(formData.get("size") ?? "M"),
      return_reason: String(formData.get("return_reason") ?? "Product damaged"),
      customer_description: String(formData.get("customer_description") ?? ""),
      requested_quantity: Number(formData.get("requested_quantity") ?? 1),
      requested_resolution: String(formData.get("requested_resolution") ?? "refund"),
    };

    const response = await fetch(`/api/customer/orders/${params.orderId}/returns`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await response.json();
    setSubmitted(true);
    setMessage(result.message ?? "Return request submitted.");
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="font-serif text-3xl text-[#6e263c]">Request a return</h1>
      <p className="mt-2 text-sm text-gray-600">Submit a request for your delivered order item. Admin will review eligibility before approval.</p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4 border border-[#eee3da] bg-white p-5">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="text-sm text-gray-700">Order number<input name="order_number" defaultValue="AP-1001" className="mt-1 w-full border border-[#e5d8cf] px-3 py-2" /></label>
          <label className="text-sm text-gray-700">Customer name<input name="customer_name" defaultValue="Customer" className="mt-1 w-full border border-[#e5d8cf] px-3 py-2" /></label>
          <label className="text-sm text-gray-700">Mobile<input name="customer_mobile" defaultValue="9999999999" className="mt-1 w-full border border-[#e5d8cf] px-3 py-2" /></label>
          <label className="text-sm text-gray-700">Email<input name="customer_email" defaultValue="customer@example.com" className="mt-1 w-full border border-[#e5d8cf] px-3 py-2" /></label>
          <label className="text-sm text-gray-700">Seller name<input name="seller_name" defaultValue="Sample seller" className="mt-1 w-full border border-[#e5d8cf] px-3 py-2" /></label>
          <label className="text-sm text-gray-700">Seller code<input name="seller_code" defaultValue="SELL-1" className="mt-1 w-full border border-[#e5d8cf] px-3 py-2" /></label>
          <label className="text-sm text-gray-700">Product<input name="product_name" defaultValue="Sample product" className="mt-1 w-full border border-[#e5d8cf] px-3 py-2" /></label>
          <label className="text-sm text-gray-700">SKU<input name="sku" defaultValue="SKU-0001" className="mt-1 w-full border border-[#e5d8cf] px-3 py-2" /></label>
          <label className="text-sm text-gray-700">Colour<input name="colour" defaultValue="Red" className="mt-1 w-full border border-[#e5d8cf] px-3 py-2" /></label>
          <label className="text-sm text-gray-700">Size<input name="size" defaultValue="M" className="mt-1 w-full border border-[#e5d8cf] px-3 py-2" /></label>
          <label className="text-sm text-gray-700">Requested quantity<input type="number" name="requested_quantity" defaultValue={1} min={1} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2" /></label>
          <label className="text-sm text-gray-700">Resolution<select name="requested_resolution" defaultValue="refund" className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2"><option value="refund">Refund</option><option value="exchange">Exchange</option></select></label>
        </div>

        <label className="block text-sm text-gray-700">Reason<select name="return_reason" defaultValue="Product damaged" className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2"><option>Product damaged</option><option>Wrong product received</option><option>Different product received</option><option>Product defective</option><option>Size issue</option><option>Colour/design mismatch</option><option>Product not as described</option><option>Missing item or accessories</option><option>Other</option></select></label>
        <label className="block text-sm text-gray-700">Additional description<textarea name="customer_description" rows={4} className="mt-1 w-full border border-[#e5d8cf] px-3 py-2" /></label>

        <button type="submit" className="border border-[#6e263c] bg-[#6e263c] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#7a2a45]">Submit request</button>
      </form>

      {submitted && <p className="mt-4 rounded border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{message}</p>}
    </main>
  );
}
