"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useCart } from "../cart/cart-context";
import type { CartProduct } from "../cart/cart-context";

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

function WishlistProductImage({ product }: { product: CartProduct }) {
  const [imageError, setImageError] = useState(false);

  return (
    <div
      className="relative aspect-[3/4] w-24 shrink-0 overflow-hidden sm:w-32"
      style={{ backgroundColor: product.color }}
    >
      {imageError ? (
        <div
          role="img"
          aria-label={`${product.name} image unavailable`}
          className="flex h-full items-center justify-center px-2 text-center text-xs text-[#6e263c]"
        >
          Image unavailable
        </div>
      ) : (
        <Image
          src={product.image}
          alt={product.name}
          fill
          sizes="(max-width: 640px) 96px, 128px"
          className="object-cover"
          onError={() => setImageError(true)}
        />
      )}
    </div>
  );
}

export default function WishlistPage() {
  const { wishlist, wishlistError, toggleWishlist, addToCart } = useCart();

  function handleAddToCart(product: CartProduct) {
    addToCart(product);
    toggleWishlist(product);
  }

  return (
    <main className="min-h-screen bg-[#fffdf9] px-4 py-8 text-[#30251f] sm:px-6 sm:py-12">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/"
          className="text-sm font-medium text-[#6e263c] underline underline-offset-4"
        >
          &larr; Back to home
        </Link>

        <h1 className="mt-6 font-serif text-3xl text-[#6e263c] sm:text-4xl">
          My Wishlist
        </h1>

        {wishlistError && (
          <p
            role="alert"
            className="mt-5 border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            {wishlistError}
          </p>
        )}

        {wishlist.length === 0 ? (
          <section className="mt-8 border border-[#eee3da] bg-white px-5 py-12 text-center sm:py-16">
            <h2 className="font-serif text-2xl">Your wishlist is empty</h2>
            <p className="mt-2 text-sm text-gray-600">
              Tap the heart on a product photo to save a style here.
            </p>
            <Link
              href="/#shop"
              className="mt-6 inline-flex bg-[#6e263c] px-6 py-3 text-xs font-semibold tracking-widest text-white transition-colors hover:bg-[#531b2d]"
            >
              EXPLORE SUITS
            </Link>
          </section>
        ) : (
          <section
            aria-label="Wishlist items"
            className="mt-8 space-y-4"
          >
            {wishlist.map((product) => (
              <article
                key={product.name}
                className="flex gap-4 border border-[#eee3da] bg-white p-3 sm:gap-5 sm:p-4"
              >
                <WishlistProductImage product={product} />
                <div className="flex min-w-0 flex-1 flex-col">
                  <p className="text-xs font-medium tracking-wide text-[#8b4654]">
                    {product.category}
                  </p>
                  <h2 className="mt-1 font-medium leading-snug sm:text-lg">
                    {product.name}
                  </h2>
                  <p className="mt-2 font-semibold">
                    {currency.format(product.price)}
                  </p>
                  <div className="mt-auto flex flex-wrap items-center gap-4 pt-4">
                    <button
                      type="button"
                      onClick={() => toggleWishlist(product)}
                      className="text-xs text-gray-500 underline underline-offset-4 hover:text-[#6e263c]"
                    >
                      Remove
                    </button>
                    {product.inStock ? (
                      <button
                        type="button"
                        onClick={() => handleAddToCart(product)}
                        className="text-xs font-semibold text-[#6e263c] underline underline-offset-4"
                      >
                        Add to bag
                      </button>
                    ) : (
                      <span className="text-xs text-red-700">Out of stock</span>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
