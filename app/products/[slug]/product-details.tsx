"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type TouchEvent } from "react";
import {
  productSlug,
  useCart,
  type CartProduct,
} from "../../cart/cart-context";

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export default function ProductDetails({ slug }: { slug: string }) {
  const router = useRouter();
  const {
    selectedProduct,
    selectedProductReady,
    addToCart,
    startBuyNow,
    storageError,
  } = useCart();
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const touchStartX = useRef<number | null>(null);

  if (!selectedProductReady) {
    return (
      <main className="min-h-screen bg-[#fffdf9] px-4 py-12 text-[#30251f]">
        <p className="mx-auto max-w-5xl text-sm text-gray-600" role="status">
          Loading product details…
        </p>
      </main>
    );
  }

  if (!selectedProduct || productSlug(selectedProduct.name) !== slug) {
    return (
      <main className="min-h-screen bg-[#fffdf9] px-4 py-12 text-[#30251f]">
        <section className="mx-auto max-w-2xl border border-[#eee3da] bg-white px-5 py-12 text-center">
          <h1 className="font-serif text-2xl text-[#6e263c]">
            Product details aren’t available
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            Open a product from the collection to view its photos and details.
          </p>
          <Link
            href="/#shop"
            className="mt-6 inline-flex bg-[#6e263c] px-6 py-3 text-xs font-semibold tracking-widest text-white transition-colors hover:bg-[#531b2d]"
          >
            EXPLORE SUITS
          </Link>
        </section>
      </main>
    );
  }

  const product = selectedProduct;
  const images =
    product.images && product.images.length > 0
      ? product.images
      : [product.image];
  const currentImage = images[currentImageIndex] ?? product.image;

  function showImage(index: number) {
    setCurrentImageIndex((index + images.length) % images.length);
  }

  function moveImage(direction: number) {
    showImage(currentImageIndex + direction);
  }

  function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const startX = touchStartX.current;
    const endX = event.changedTouches[0]?.clientX;
    touchStartX.current = null;
    if (startX === null || endX === undefined || images.length < 2) return;

    const swipeDistance = endX - startX;
    if (Math.abs(swipeDistance) > 40) {
      moveImage(swipeDistance < 0 ? 1 : -1);
    }
  }

  function handleBuyNow(item: CartProduct) {
    startBuyNow(item);
    router.push("/buy-now");
  }

  return (
    <main className="min-h-screen bg-[#fffdf9] px-4 py-8 text-[#30251f] sm:px-6 sm:py-12">
      <div className="mx-auto max-w-6xl">
        <Link
          href="/#shop"
          className="text-sm font-medium text-[#6e263c] underline underline-offset-4"
        >
          ← Back to collection
        </Link>

        {storageError && (
          <p
            role="alert"
            className="mt-5 border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            {storageError}
          </p>
        )}

        <div className="mt-8 grid gap-8 md:grid-cols-2 md:gap-12">
          <div>
            <div
              className="relative aspect-[3/4] overflow-hidden bg-white"
              style={{ backgroundColor: product.color }}
              onTouchStart={(event) => {
                touchStartX.current =
                  event.changedTouches[0]?.clientX ?? null;
              }}
              onTouchEnd={handleTouchEnd}
            >
              {failedImage === currentImage ? (
                <div
                  role="img"
                  aria-label={`${product.name} photo unavailable`}
                  className="flex h-full items-center justify-center text-sm text-[#6e263c]"
                >
                  Photo unavailable
                </div>
              ) : (
                <Image
                  key={currentImage}
                  src={currentImage}
                  alt={`${product.name}, photo ${currentImageIndex + 1}`}
                  fill
                  priority
                  sizes="(max-width: 768px) 100vw, 50vw"
                  className="object-cover"
                  onError={() => setFailedImage(currentImage)}
                />
              )}

              {images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => moveImage(-1)}
                    aria-label="Show previous product photo"
                    className="absolute left-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-xl text-[#6e263c] shadow-sm hover:bg-white"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    onClick={() => moveImage(1)}
                    aria-label="Show next product photo"
                    className="absolute right-3 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-xl text-[#6e263c] shadow-sm hover:bg-white"
                  >
                    ›
                  </button>
                </>
              )}
            </div>

            {images.length > 1 && (
              <div
                className="mt-3 flex gap-3 overflow-x-auto pb-2"
                aria-label="Product photo thumbnails"
              >
                {images.map((image, index) => (
                  <button
                    key={`${image}-${index}`}
                    type="button"
                    onClick={() => showImage(index)}
                    aria-label={`View product photo ${index + 1}`}
                    aria-pressed={index === currentImageIndex}
                    className={`relative h-20 w-16 shrink-0 overflow-hidden border-2 sm:h-24 sm:w-20 ${
                      index === currentImageIndex
                        ? "border-[#6e263c]"
                        : "border-transparent"
                    }`}
                  >
                    <Image
                      src={image}
                      alt=""
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            <p className="mt-2 text-center text-xs text-gray-500" aria-live="polite">
              Photo {currentImageIndex + 1} of {images.length}
            </p>
          </div>

          <section className="flex flex-col">
            <p className="text-xs font-medium tracking-[0.16em] text-[#8b4654]">
              {product.category}
            </p>
            <h1 className="mt-2 font-serif text-3xl text-[#6e263c] sm:text-4xl">
              {product.name}
            </h1>
            <div className="mt-4 flex items-center gap-3">
              <span className="text-xl font-semibold">
                {currency.format(product.price)}
              </span>
              <span className="text-sm text-gray-400 line-through">
                {currency.format(product.oldPrice)}
              </span>
            </div>
            <p
              className={`mt-4 text-sm ${
                product.inStock ? "text-green-700" : "text-red-700"
              }`}
            >
              {product.inStock ? "In stock" : "Out of stock"}
            </p>
            <p className="mt-6 text-sm leading-6 text-gray-600">
              Browse the available photos to see this style from different
              angles. Additional product photos can be added to this product’s
              image list when they are available.
            </p>
            <div className="mt-8 grid gap-3 sm:max-w-sm">
              <button
                type="button"
                onClick={() => addToCart(product)}
                disabled={!product.inStock}
                className="w-full border border-[#6e263c] py-3 text-xs font-semibold tracking-[0.1em] text-[#6e263c] transition-colors hover:bg-[#6e263c] hover:text-white disabled:cursor-not-allowed disabled:border-gray-300 disabled:text-gray-400"
              >
                ADD TO CART
              </button>
              <button
                type="button"
                onClick={() => handleBuyNow(product)}
                disabled={!product.inStock}
                className="w-full bg-[#6e263c] py-3 text-xs font-semibold tracking-[0.1em] text-white transition-colors hover:bg-[#531b2d] disabled:cursor-not-allowed disabled:bg-gray-300"
              >
                BUY NOW
              </button>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
