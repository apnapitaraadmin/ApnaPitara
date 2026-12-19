"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useCart } from "../cart/cart-context";

export default function BuyNowPage() {
  const router = useRouter();
  const { buyNowProduct, buyNowReady, storageError, clearBuyNow } = useCart();

  useEffect(() => {
    if (buyNowReady && buyNowProduct) {
      router.replace("/cart?checkout=1&purchase=single");
    }
  }, [buyNowProduct, buyNowReady, router]);

  if (!buyNowReady || buyNowProduct) {
    return (
      <main className="min-h-screen bg-[#fffdf9] px-4 py-12 text-[#30251f]">
        <p className="mx-auto max-w-3xl text-sm text-gray-600" role="status">
          Preparing your single-item checkout…
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#fffdf9] px-4 py-8 text-[#30251f] sm:px-6 sm:py-12">
      <section className="mx-auto max-w-2xl border border-[#eee3da] bg-white px-5 py-12 text-center">
        {storageError && (
          <p
            role="alert"
            className="mb-5 border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            {storageError}
          </p>
        )}
        <h1 className="font-serif text-2xl text-[#6e263c]">
          No item selected
        </h1>
        <p className="mt-2 text-sm text-gray-600">
          Choose an in-stock product and select Buy Now to continue.
        </p>
        <Link
          href="/#shop"
          onClick={clearBuyNow}
          className="mt-6 inline-flex bg-[#6e263c] px-6 py-3 text-xs font-semibold tracking-widest text-white transition-colors hover:bg-[#531b2d]"
        >
          EXPLORE SUITS
        </Link>
      </section>
    </main>
  );
}
