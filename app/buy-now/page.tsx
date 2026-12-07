"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useCart } from "../cart/cart-context";

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export default function BuyNowPage() {
  const { buyNowProduct, buyNowReady, storageError, clearBuyNow } = useCart();
  const [imageError, setImageError] = useState(false);

  return (
    <main className="min-h-screen bg-[#fffdf9] px-4 py-8 text-[#30251f] sm:px-6 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/"
          onClick={clearBuyNow}
          className="text-sm font-medium text-[#6e263c] underline underline-offset-4"
        >
          ← Continue shopping
        </Link>

        <h1 className="mt-6 font-serif text-3xl text-[#6e263c] sm:text-4xl">
          Buy this item
        </h1>

        {storageError && (
          <p
            role="alert"
            className="mt-5 border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            {storageError}
          </p>
        )}

        {!buyNowReady ? (
          <p className="mt-8 text-sm text-gray-600" role="status">
            Loading your selected item…
          </p>
        ) : buyNowProduct ? (
          <section className="mt-8 border border-[#eee3da] bg-white p-4 sm:p-6">
            <article className="flex gap-4 sm:gap-6">
              <div
                className="relative aspect-[3/4] w-28 shrink-0 overflow-hidden sm:w-40"
                style={{ backgroundColor: buyNowProduct.color }}
              >
                {imageError ? (
                  <div
                    role="img"
                    aria-label={`${buyNowProduct.name} image unavailable`}
                    className="flex h-full items-center justify-center px-2 text-center text-xs text-[#6e263c]"
                  >
                    Image unavailable
                  </div>
                ) : (
                  <Image
                    src={buyNowProduct.image}
                    alt={buyNowProduct.name}
                    fill
                    sizes="(max-width: 640px) 112px, 160px"
                    className="object-cover"
                    onError={() => setImageError(true)}
                  />
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <p className="text-xs font-medium tracking-wide text-[#8b4654]">
                  {buyNowProduct.category}
                </p>
                <h2 className="mt-1 font-medium leading-snug sm:text-lg">
                  {buyNowProduct.name}
                </h2>
                <p className="mt-2 text-sm text-gray-600">Quantity: 1</p>
                <p className="mt-auto pt-4 font-semibold">
                  {currency.format(buyNowProduct.price)}
                </p>
              </div>
            </article>

            <div className="mt-6 flex justify-between border-t border-[#eee3da] pt-4 font-semibold">
              <span>Item total</span>
              <span>{currency.format(buyNowProduct.price)}</span>
            </div>
            <p className="mt-4 border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900">
              This is a single-item purchase preview. Checkout and prepaid
              payments are not set up yet, so no order or payment will be made.
            </p>
          </section>
        ) : (
          <section className="mt-8 border border-[#eee3da] bg-white px-5 py-12 text-center">
            <h2 className="font-serif text-2xl">No item selected</h2>
            <p className="mt-2 text-sm text-gray-600">
              Choose an in-stock product and select Buy Now to see it here.
            </p>
            <Link
              href="/#shop"
              className="mt-6 inline-flex bg-[#6e263c] px-6 py-3 text-xs font-semibold tracking-widest text-white transition-colors hover:bg-[#531b2d]"
            >
              EXPLORE SUITS
            </Link>
          </section>
        )}
      </div>
    </main>
  );
}
