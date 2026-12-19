"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { productSlug, useCart } from "./cart/cart-context";


type Product = {
  name: string;
  price: number;
  oldPrice: number;
  category: string;
  color: string;
  image: string;
  images?: string[];
  inStock: boolean;
};

type FooterItem = {
  label: string;
  href?: string;
};

function isProduct(value: unknown): value is Product {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const product = value as Record<string, unknown>;
  return (
    typeof product.name === "string" &&
    typeof product.price === "number" &&
    Number.isFinite(product.price) &&
    typeof product.oldPrice === "number" &&
    Number.isFinite(product.oldPrice) &&
    typeof product.category === "string" &&
    typeof product.color === "string" &&
    typeof product.image === "string" &&
    (product.images === undefined ||
      (Array.isArray(product.images) &&
        product.images.every((image) => typeof image === "string"))) &&
    typeof product.inStock === "boolean"
  );
}

function isStorefrontCatalog(
  value: unknown,
): value is { products: Product[]; imageWarning: boolean } {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return false;
  }

  const catalog = value as Record<string, unknown>;
  return (
    Array.isArray(catalog.products) &&
    catalog.products.every(isProduct) &&
    typeof catalog.imageWarning === "boolean"
  );
}

function FooterLotus({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 48"
      fill="none"
      className={className}
    >
      <path
        d="M32 39C23 31 16 24 18 15c7 2 12 7 14 14 2-11 7-18 15-21 2 12-3 23-15 31Zm0 0C22 34 12 30 7 21c7-1 15 2 21 9-5-10-6-18-2-26 8 7 11 17 6 35Zm0 0c10-5 20-9 25-18-7-1-15 2-21 9 5-10 6-18 2-26-8 7-11 17-6 35ZM12 41h40"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.5"
      />
    </svg>
  );
}

function FooterLink({ item }: { item: FooterItem }) {
  const className =
    "group flex min-h-10 items-center justify-between gap-3 border-b border-white/10 py-2 text-sm text-[#fff8f0]/80 transition-colors last:border-b-0 hover:text-[#f3b2bd]";

  if (!item.href) {
    return (
      <span
        aria-disabled="true"
        title="Page not available yet"
        className={`${className} cursor-not-allowed text-[#fff8f0]/45`}
      >
        {item.label}
        <span aria-hidden="true" className="text-xs text-[#e58a98]/70">
          ›
        </span>
      </span>
    );
  }

  return (
    <Link href={item.href} className={className}>
      {item.label}
      <span
        aria-hidden="true"
        className="text-xs text-[#e58a98] transition-transform group-hover:translate-x-1"
      >
        ›
      </span>
    </Link>
  );
}

const products: Product[] = [
  {
    name: "Elegant Pink Suit",
    price: 1299,
    oldPrice: 1899,
    category: "Printed",
    color: "#e8d8ca",
    image: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=700&q=85",
    inStock: true,
  },
  {
    name: "Royal Blue Suit",
    price: 1899,
    oldPrice: 2599,
    category: "Festive",
    color: "#d8c4ce",
    image: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=700&q=85",
    inStock: true,
  },
  {
    name: "Pink Embroidered Suit",
    price: 899,
    oldPrice: 1299,
    category: "Daily Wear",
    color: "#d8dfce",
    image: "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?auto=format&fit=crop&w=700&q=85",
    inStock: true,
  },
  {
    name: "Classic Navy Suit",
    price: 1499,
    oldPrice: 2199,
    category: "Printed",
    color: "#e7d9b9",
    image: "https://images.unsplash.com/photo-1512436991641-6745cdb1723f?auto=format&fit=crop&w=700&q=85",
    inStock: true,
  },
  {
    name: "Marigold Festive Suit",
    price: 2199,
    oldPrice: 2999,
    category: "Festive",
    color: "#f1dcc1",
    image: "https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=700&q=85",
    inStock: true,
  },
  {
    name: "Sage Green Cotton Suit",
    price: 1099,
    oldPrice: 1599,
    category: "Daily Wear",
    color: "#dce5d6",
    image: "https://images.unsplash.com/photo-1609357605129-26f69add5d6e?auto=format&fit=crop&w=700&q=85",
    inStock: true,
  },
  {
    name: "Midnight Floral Suit",
    price: 1699,
    oldPrice: 2299,
    category: "Printed",
    color: "#d9d5dc",
    image: "https://images.unsplash.com/photo-1591369822096-ffd140ec948f?auto=format&fit=crop&w=700&q=85",
    inStock: true,
  },
  {
    name: "Ruby Celebration Suit",
    price: 2499,
    oldPrice: 3299,
    category: "Festive",
    color: "#ead2cf",
    image: "https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=700&q=85",
    inStock: false,
  },
  {
    name: "Ivory Garden Suit",
    price: 1499,
    oldPrice: 1999,
    category: "Printed",
    color: "#eee5d4",
    image: "https://images.unsplash.com/photo-1544441893-675973e31985?auto=format&fit=crop&w=700&q=85",
    inStock: true,
  },
  {
    name: "Rosewood Embroidered Suit",
    price: 1999,
    oldPrice: 2799,
    category: "Embroidered",
    color: "#e9d4d5",
    image: "https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=700&q=85",
    inStock: true,
  },
  {
    name: "Indigo Block Print Suit",
    price: 1399,
    oldPrice: 1899,
    category: "Printed",
    color: "#d4dce5",
    image: "https://images.unsplash.com/photo-1551232864-3f0890e580d9?auto=format&fit=crop&w=700&q=85",
    inStock: true,
  },
  {
    name: "Peach Everyday Suit",
    price: 999,
    oldPrice: 1499,
    category: "Daily Wear",
    color: "#f1ddd4",
    image: "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=700&q=85",
    inStock: true,
  },
  {
    name: "Emerald Occasion Suit",
    price: 2699,
    oldPrice: 3499,
    category: "Festive",
    color: "#d2dfd5",
    image: "https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=700&q=85",
    inStock: true,
  },
  {
    name: "Lavender Meadow Suit",
    price: 1599,
    oldPrice: 2199,
    category: "Printed",
    color: "#e2d9e9",
    image: "https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=700&q=85",
    inStock: true,
  },
  {
    name: "Golden Thread Suit",
    price: 2899,
    oldPrice: 3799,
    category: "Embroidered",
    color: "#eee0bd",
    image: "https://images.unsplash.com/photo-1485230895905-ec40ba36b9bc?auto=format&fit=crop&w=700&q=85",
    inStock: false,
  },
  {
    name: "Terracotta Day Suit",
    price: 1199,
    oldPrice: 1699,
    category: "Daily Wear",
    color: "#eed8cb",
    image: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=700&q=85",
    inStock: true,
  },
  {
    name: "Pearl White Suit",
    price: 1799,
    oldPrice: 2399,
    category: "Embroidered",
    color: "#eee9df",
    image: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=700&q=85",
    inStock: true,
  },
  {
    name: "Mulberry Print Suit",
    price: 1499,
    oldPrice: 2099,
    category: "Printed",
    color: "#e6d5dc",
    image: "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=700&q=85",
    inStock: true,
  },
  {
    name: "Peacock Blue Suit",
    price: 2399,
    oldPrice: 3199,
    category: "Festive",
    color: "#d3e1e1",
    image: "https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=700&q=85",
    inStock: true,
  },
  {
    name: "Blush Cotton Suit",
    price: 1199,
    oldPrice: 1699,
    category: "Daily Wear",
    color: "#efd9dc",
    image: "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?auto=format&fit=crop&w=700&q=85",
    inStock: true,
  },
];

const heroSlides = products.slice(0, 10).map(({ name, image }) => ({
  name,
  image,
}));

function ProductImage({
  product,
  isWishlisted,
  onToggleWishlist,
}: {
  product: Product;
  isWishlisted: boolean;
  onToggleWishlist: () => void;
}) {
  const [hasError, setHasError] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  return (
    <div
      className="product-image relative flex aspect-[3/4] items-center justify-center overflow-hidden"
      style={{ backgroundColor: product.color }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocusCapture={() => setIsFocused(true)}
      onBlurCapture={() => setIsFocused(false)}
    >
      {hasError || !product.image ? (
        <div
          className="flex h-full w-full flex-col items-center justify-center gap-3 text-[#6e263c]"
          role="img"
          aria-label={`${product.name} image unavailable`}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 64 80"
            className="h-20 w-16"
            fill="none"
          >
            <path
              d="M23 12h18l4 12 11 8-7 10-6-4 2 29H19l2-29-6 4-7-10 11-8 4-12Z"
              fill="currentColor"
              opacity=".18"
            />
            <path
              d="M23 12h18l4 12 11 8-7 10-6-4 2 29H19l2-29-6 4-7-10 11-8 4-12Z"
              stroke="currentColor"
              strokeWidth="2"
            />
            <path
              d="M24 12c0 5 3 8 8 8s8-3 8-8"
              stroke="currentColor"
              strokeWidth="2"
            />
          </svg>
          <span className="text-xs">Image unavailable</span>
        </div>
      ) : (
        <Image
          src={product.image}
          alt={product.name}
          fill
          sizes="(max-width: 768px) 50vw, 25vw"
          className="object-cover"
          loading="lazy"
          onError={() => setHasError(true)}
        />
      )}
      <button
        type="button"
        onClick={onToggleWishlist}
        aria-label={
          isWishlisted
            ? `Remove ${product.name} from wishlist`
            : `Add ${product.name} to wishlist`
        }
        aria-pressed={isWishlisted}
        title={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
        className="wishlist-heart absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#6e263c] shadow-sm hover:bg-white"
        style={{ opacity: isHovered || isFocused ? 1 : undefined }}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill={isWishlisted ? "currentColor" : "none"}
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M20.8 8.7c0 4.2-8.8 10-8.8 10S3.2 12.9 3.2 8.7a4.5 4.5 0 0 1 8.8-1.3 4.5 4.5 0 0 1 8.8 1.3Z" />
        </svg>
      </button>
    </div>
  );
}

export default function Home() {
  const router = useRouter();
  const [firstName, setFirstName] = useState<string | null>(null);
  const [publishedProducts, setPublishedProducts] = useState<Product[] | null>(
    null,
  );
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogImageWarning, setCatalogImageWarning] = useState(false);
  const [category, setCategory] = useState("All");
  const [visibleCount, setVisibleCount] = useState(8);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [minimumPrice, setMinimumPrice] = useState("");
  const [maximumPrice, setMaximumPrice] = useState("");
  const [priceSort, setPriceSort] = useState("featured");
  const [failedHeroSlide, setFailedHeroSlide] = useState<number | null>(null);
  const [currentHeroSlide, setCurrentHeroSlide] = useState(0);
  const [heroAutoplayPaused, setHeroAutoplayPaused] = useState(false);
  const [heroHovered, setHeroHovered] = useState(false);
  const [heroFocused, setHeroFocused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [logoImageError, setLogoImageError] = useState(false);
  const {
    addToCart,
    itemCount,
    storageError,
    wishlistCount,
    wishlistError,
    isWishlisted,
    toggleWishlist,
    startBuyNow,
    openProductDetails,
  } = useCart();
  const [recentlyAddedProduct, setRecentlyAddedProduct] = useState<string | null>(
    null,
  );
  const recentlyAddedProductRef = useRef<string | null>(null);
  const feedbackTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    const supabase = createSupabaseBrowserClient();

    async function loadFirstName() {
      try {
        const response = await fetch("/api/customer/profile", {
          cache: "no-store",
        });
        if (!response.ok) {
          if (active) setFirstName(null);
          return;
        }

        const result: unknown = await response.json();
        if (
          typeof result === "object" &&
          result !== null &&
          "data" in result &&
          typeof result.data === "object" &&
          result.data !== null &&
          "profile" in result.data
        ) {
          const profile = result.data.profile;
          if (
            typeof profile === "object" &&
            profile !== null &&
            "firstName" in profile &&
            typeof profile.firstName === "string"
          ) {
            if (active) setFirstName(profile.firstName.trim() || null);
            return;
          }
        }

        if (active) setFirstName(null);
      } catch {
        if (active) setFirstName(null);
      }
    }

    void loadFirstName();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void loadFirstName();
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function loadPublishedProducts() {
      try {
        const response = await fetch("/api/storefront/products", {
          cache: "no-store",
        });
        const result: unknown = await response.json();

        if (!response.ok) {
          const message =
            typeof result === "object" &&
            result !== null &&
            !Array.isArray(result) &&
            typeof (result as Record<string, unknown>).error === "string"
              ? (result as Record<string, string>).error
              : "Published products could not be loaded.";
          throw new Error(message);
        }
        if (!isStorefrontCatalog(result)) {
          throw new Error("The storefront returned an invalid product catalogue.");
        }

        if (active) {
          setPublishedProducts(result.products);
          setCatalogImageWarning(result.imageWarning);
        }
      } catch (error) {
        if (active) {
          setCatalogError(
            error instanceof Error
              ? error.message
              : "Published products could not be loaded.",
          );
        }
      }
    }

    void loadPublishedProducts();
    return () => {
      active = false;
    };
  }, []);

  useEffect(
    () => () => {
      if (feedbackTimeoutRef.current !== null) {
        window.clearTimeout(feedbackTimeoutRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    function closePanels() {
      setSearchOpen(false);
      setFilterOpen(false);
    }

    window.addEventListener("pageshow", closePanels);
    window.addEventListener("popstate", closePanels);
    return () => {
      window.removeEventListener("pageshow", closePanels);
      window.removeEventListener("popstate", closePanels);
    };
  }, []);

  useEffect(() => {
    const motionPreference = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    );
    const updateMotionPreference = () =>
      setPrefersReducedMotion(motionPreference.matches);

    updateMotionPreference();
    motionPreference.addEventListener("change", updateMotionPreference);
    return () =>
      motionPreference.removeEventListener("change", updateMotionPreference);
  }, []);

  useEffect(() => {
    if (
      heroAutoplayPaused ||
      heroHovered ||
      heroFocused ||
      prefersReducedMotion
    ) {
      return;
    }

    const intervalId = window.setInterval(() => {
      setCurrentHeroSlide((index) => (index + 1) % heroSlides.length);
    }, 4500);

    return () => window.clearInterval(intervalId);
  }, [
    currentHeroSlide,
    heroAutoplayPaused,
    heroFocused,
    heroHovered,
    prefersReducedMotion,
  ]);

  useEffect(() => {
    if (
      typeof IntersectionObserver === "undefined" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.target instanceof HTMLElement) {
            entry.target.dataset.revealed = "true";
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -48px 0px" },
    );

    function observeTargets(root: ParentNode) {
      if (root instanceof HTMLElement && root.matches("[data-reveal]")) {
        observer.observe(root);
      }
      root
        .querySelectorAll<HTMLElement>("[data-reveal]")
        .forEach((target) => observer.observe(target));
    }

    observeTargets(document);
    document.body.dataset.revealReady = "true";

    const mutationObserver = new MutationObserver((records) => {
      records.forEach((record) => {
        record.addedNodes.forEach((node) => {
          if (node instanceof HTMLElement) observeTargets(node);
        });
      });
    });
    mutationObserver.observe(document.body, { childList: true, subtree: true });

    return () => {
      mutationObserver.disconnect();
      observer.disconnect();
      delete document.body.dataset.revealReady;
    };
  }, []);

  function handleAddToCart(product: Product) {
    closeFloatingPanels();
    if (recentlyAddedProductRef.current === product.name) return;

    addToCart(product);
    recentlyAddedProductRef.current = product.name;
    setRecentlyAddedProduct(product.name);

    if (feedbackTimeoutRef.current !== null) {
      window.clearTimeout(feedbackTimeoutRef.current);
    }
    feedbackTimeoutRef.current = window.setTimeout(() => {
      if (recentlyAddedProductRef.current === product.name) {
        recentlyAddedProductRef.current = null;
      }
      setRecentlyAddedProduct((current) =>
        current === product.name ? null : current,
      );
    }, 2500);
  }

  function handleBuyNow(product: Product) {
    closeFloatingPanels();
    startBuyNow(product);
    router.push("/buy-now");
  }

  function handleOpenProductDetails(product: Product) {
    closeFloatingPanels();
    openProductDetails(product);
    router.push(`/products/${productSlug(product.name)}`);
  }

  function closeFloatingPanels() {
    setSearchOpen(false);
    setFilterOpen(false);
  }

  // Show nothing while loading, so sample items don't flash and then change.
  const catalogLoading = publishedProducts === null && !catalogError;
  // Use the sample catalogue if nothing is published or loading failed.
  const catalogProducts = catalogLoading
    ? []
    : publishedProducts?.length
      ? publishedProducts
      : products;
  const categories = [
    "All",
    ...new Set(catalogProducts.map((product) => product.category)),
  ];
  const categoryProducts =
    category === "All"
      ? catalogProducts
      : catalogProducts.filter((product) => product.category === category);
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const minPrice = minimumPrice === "" ? 0 : Number(minimumPrice);
  const maxPrice = maximumPrice === "" ? Number.POSITIVE_INFINITY : Number(maximumPrice);
  const filteredProducts = categoryProducts
    .filter(
      (product) =>
        `${product.name} ${product.category}`
          .toLowerCase()
          .includes(normalizedSearch) &&
        product.price >= minPrice &&
        product.price <= maxPrice,
    )
    .sort((first, second) => {
      if (priceSort === "low-to-high") return first.price - second.price;
      if (priceSort === "high-to-low") return second.price - first.price;
      return 0;
    });
  const visibleProducts = filteredProducts.slice(0, visibleCount);

  return (
    <main className="min-h-screen bg-[#fffdf9] text-[#30251f]">
      <div className="bg-[#6e263c] px-4 py-2.5 text-center text-[11px] font-medium tracking-[0.12em] text-white sm:text-xs">
        ✨ FIRST ORDER? DISCOVER YOUR ETHNIC STYLE
      </div>
      {catalogError && (
        <p
          role="alert"
          className="mx-auto mt-3 max-w-7xl px-4 text-sm text-amber-800 sm:px-5"
        >
          Published products could not be loaded; showing the sample catalogue.
          {" "}{catalogError}
        </p>
      )}
      {catalogImageWarning && (
        <p
          role="status"
          className="mx-auto mt-3 max-w-7xl px-4 text-sm text-amber-800 sm:px-5"
        >
          Some product images are temporarily unavailable. Please check back
          soon.
        </p>
      )}
      {storageError && (
        <p
          role="alert"
          className="mx-auto mt-3 max-w-7xl px-4 text-sm text-amber-800 sm:px-5"
        >
          {storageError}
        </p>
      )}

      <div className="fixed bottom-5 right-3 z-50 flex flex-col items-end gap-3 sm:bottom-6 sm:right-5">
        <Link
          href="/cart"
          onClick={closeFloatingPanels}
          aria-label={`Shopping bag, ${itemCount} items`}
          title="View shopping bag"
          className="relative flex h-11 w-11 items-center justify-center rounded-full border border-[#eadbd3] bg-white text-[#6e263c] shadow-lg shadow-[#39272b]/20 transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6e263c] sm:h-12 sm:w-12"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M5 8h14l1 12H4L5 8Z" />
            <path d="M9 9V6a3 3 0 0 1 6 0v3" />
          </svg>
          <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-[#6e263c] px-1 text-center text-[10px] leading-4 text-white">
            {itemCount}
          </span>
        </Link>

        {searchOpen ? (
          <form
            role="search"
            className="flex w-[min(20rem,calc(100vw-5rem))] items-center gap-1 rounded-full border border-[#eadbd3] bg-white p-2 pl-3 shadow-xl shadow-[#39272b]/15 sm:gap-2 sm:pl-4"
            onSubmit={(event) => {
              event.preventDefault();
              closeFloatingPanels();
              document
                .getElementById("shop")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-5 w-5 shrink-0 text-[#6e263c]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            >
              <circle cx="10.8" cy="10.8" r="6.8" />
              <path d="m16 16 4.5 4.5" />
            </svg>
            <input
              autoFocus
              type="text"
              inputMode="search"
              maxLength={50}
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(
                  event.target.value
                    .replace(/[^\p{L}\p{N}\s&]/gu, "")
                    .slice(0, 50),
                );
                setVisibleCount(8);
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") setSearchOpen(false);
              }}
              placeholder="Search products or categories"
              aria-label="Search products by name or category"
              title="Use up to 50 letters, numbers, spaces, and & only"
              className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[#30251f] outline-none placeholder:text-gray-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setVisibleCount(8);
                }}
                aria-label="Clear search"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-[#f4e9df]"
              >
                <span aria-hidden="true" className="text-lg leading-none">
                  ×
                </span>
              </button>
            )}
            <button
              type="submit"
              aria-label="Show search results"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#6e263c] text-white transition-colors hover:bg-[#531b2d]"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              >
                <circle cx="10.8" cy="10.8" r="6.8" />
                <path d="m16 16 4.5 4.5" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              aria-label="Close search"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-[#f4e9df]"
            >
              <span aria-hidden="true" className="text-lg leading-none">
                ×
              </span>
            </button>
          </form>
        ) : (

          <button
            type="button"
            onClick={() => {
              setFilterOpen(false);
              setSearchOpen(true);
            }}
            aria-label="Open product search"
            aria-expanded={false}
            title="Search products"
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[#6e263c] text-white shadow-lg shadow-[#39272b]/20 transition-transform hover:scale-105 hover:bg-[#531b2d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6e263c] sm:h-12 sm:w-12"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            >
              <circle cx="10.8" cy="10.8" r="6.8" />
              <path d="m16 16 4.5 4.5" />
            </svg>
          </button>
        )}

        <div className="relative">
          {filterOpen && (
            <div
              role="region"
              aria-label="Product price filters"
              className="fixed bottom-5 right-16 max-h-[min(26rem,calc(100dvh-2rem))] w-[min(19rem,calc(100vw-6rem))] overflow-y-auto rounded-xl border border-[#eadbd3] bg-white p-4 shadow-xl shadow-[#39272b]/15 sm:bottom-6 sm:right-20"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-serif text-lg text-[#6e263c]">
                  Filter by price
                </h2>
                <button
                  type="button"
                  onClick={() => setFilterOpen(false)}
                  aria-label="Close price filters"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-gray-500 hover:bg-[#f4e9df]"
                >
                  <span aria-hidden="true" className="text-lg leading-none">
                    ×
                  </span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs font-medium text-gray-600">
                  Minimum price
                  <input
                    type="number"
                    min="100"
                    step="50"
                    value={minimumPrice}
                    onChange={(event) => {
                      setMinimumPrice(event.target.value);
                      setVisibleCount(8);
                    }}
                    placeholder="₹100"
                    className="mt-1 w-full rounded-lg border border-[#e5d8cf] px-3 py-2 text-sm text-[#30251f] outline-none focus:border-[#6e263c]"
                  />
                </label>
                <label className="text-xs font-medium text-gray-600">
                  Maximum price
                  <input
                    type="number"
                    min="500"
                    step="50"
                    value={maximumPrice}
                    onChange={(event) => {
                      setMaximumPrice(event.target.value);
                      setVisibleCount(8);
                    }}
                    placeholder="₹500+"
                    className="mt-1 w-full rounded-lg border border-[#e5d8cf] px-3 py-2 text-sm text-[#30251f] outline-none focus:border-[#6e263c]"
                  />
                </label>
              </div>
              <label className="mt-4 block text-xs font-medium text-gray-600">
                Sort price
                <select
                  value={priceSort}
                  onChange={(event) => {
                    setPriceSort(event.target.value);
                    setVisibleCount(8);
                  }}
                  className="mt-1 w-full rounded-lg border border-[#e5d8cf] bg-white px-3 py-2 text-sm text-[#30251f] outline-none focus:border-[#6e263c]"
                >
                  <option value="featured">Recommended</option>
                  <option value="low-to-high">Price: low to high</option>
                  <option value="high-to-low">Price: high to low</option>
                </select>
              </label>
              <button
                type="button"
                onClick={() => {
                  setMinimumPrice("");
                  setMaximumPrice("");
                  setPriceSort("featured");
                  setVisibleCount(8);
                }}
                className="mt-4 text-xs font-semibold text-[#6e263c] underline underline-offset-4"
              >
                Clear price filters
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setSearchOpen(false);
              setFilterOpen((open) => !open);
            }}
            aria-label="Toggle price filters"
            aria-expanded={filterOpen}
            title="Filter and sort by price"
            className={`relative flex h-11 w-11 items-center justify-center rounded-full text-white shadow-lg shadow-[#39272b]/20 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6e263c] sm:h-12 sm:w-12 ${
              filterOpen ? "bg-[#531b2d]" : "bg-[#6e263c] hover:bg-[#531b2d]"
            }`}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 7h9M17 7h3M4 17h3m5 0h8M13 4v6M7 14v6" />
            </svg>
            {(minimumPrice || maximumPrice || priceSort !== "featured") && (
              <span className="absolute right-0 top-0 h-3 w-3 rounded-full border-2 border-[#fffdf9] bg-[#d6a56f]" />
            )}
          </button>
        </div>
      </div>

      <header className="mx-auto flex max-w-7xl items-center justify-between gap-1 border-b border-[#eee3da] bg-[#fffdf9] px-3 py-3 sm:gap-4 sm:px-5 sm:py-4">
        <button
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#5b3440] transition-colors hover:bg-[#f4e9df] md:hidden sm:h-10 sm:w-10"
          aria-label="Open menu"
          type="button"
          onClick={closeFloatingPanels}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
        <a
          href="#home"
          aria-label="Apna Pitara home"
          className="shrink-0"
        >
          {logoImageError ? (
            <span className="text-lg font-serif font-bold tracking-wide text-[#6e263c] md:text-2xl">
              Apna Pitara
            </span>
          ) : (
            <Image
              src="/apna-pitara-logo.png"
              alt="Apna Pitara — Ethnic wear made with love"
              width={928}
              height={619}
              priority
              onError={() => setLogoImageError(true)}
              className="h-auto w-[72px] min-[360px]:w-[84px] sm:w-[110px] md:w-[140px]"
            />
          )}
        </a>
        <nav className="hidden flex-1 justify-center gap-8 text-sm font-medium text-[#4c3b36] md:flex">
          <a className="transition-colors hover:text-[#8b4654]" href="#shop">New Arrivals</a>
          <a className="transition-colors hover:text-[#8b4654]" href="#about">Our Story</a>
        </nav>
        <div className="ml-auto flex items-center gap-0 sm:gap-2 md:ml-0">
        <Link
          href="/wishlist"
          onClick={closeFloatingPanels}
          className="flex h-9 w-9 items-center justify-center rounded-full p-0 text-[#5b3440] transition-colors hover:bg-[#f4e9df] sm:h-10 sm:w-auto sm:gap-2 sm:px-3"
          aria-label="Wishlist"
          title="Wishlist"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20.8 8.7c0 4.2-8.8 10-8.8 10S3.2 12.9 3.2 8.7a4.5 4.5 0 0 1 8.8-1.3 4.5 4.5 0 0 1 8.8 1.3Z" />
          </svg>
          <span className="hidden text-sm sm:inline">
            My Wishlist ({wishlistCount})
          </span>
        </Link>
        <Link
          href="/cart"
          onClick={closeFloatingPanels}
          className="relative flex h-9 w-9 items-center justify-center rounded-full p-0 text-[#5b3440] transition-colors hover:bg-[#f4e9df] sm:h-10 sm:w-auto sm:gap-2 sm:px-3"
          aria-label={`Shopping bag, ${itemCount} items`}
          title="Shopping bag"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 8h14l1 12H4L5 8Z" />
            <path d="M9 9V6a3 3 0 0 1 6 0v3" />
          </svg>
          <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-[#6e263c] px-1 text-center text-[10px] leading-4 text-white sm:static sm:min-w-0 sm:bg-transparent sm:px-0 sm:text-sm sm:leading-normal sm:text-[#5b3440]">
            {itemCount}
          </span>
        </Link>
        <button
          className="flex h-11 w-11 flex-col items-center justify-center gap-0.5 rounded-full text-[#5b3440] transition-colors hover:bg-[#f4e9df] sm:h-12 sm:w-12"
          aria-label={firstName ? `${firstName}'s account` : "Login"}
          title={firstName ? `${firstName}'s account` : "Login"}
          type="button"
          onClick={() => {
            closeFloatingPanels();
            router.push("/account/login?next=%2F");
          }}
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="8" r="3.25" />
            <path d="M5.5 20a6.5 6.5 0 0 1 13 0" />
          </svg>
          <span className="max-w-10 truncate text-[9px] font-semibold leading-none sm:max-w-12 sm:text-[10px]">
            {firstName ?? "Login"}
          </span>
        </button>
        </div>
      </header>

      {wishlistError && (
        <p
          role="alert"
          className="mx-auto mt-3 max-w-7xl px-5 text-sm text-amber-900"
        >
          {wishlistError}
        </p>
      )}

      <section id="home" className="mx-auto grid max-w-7xl grid-cols-1 lg:grid-cols-2">
        <div className="flex flex-col justify-center bg-[#f4e9df] px-8 py-14 md:px-16 md:py-24">
          <p className="mb-5 text-[11px] font-semibold tracking-[0.2em] text-[#8b4654] sm:text-xs">
            THE NEW ETHNIC COLLECTION
          </p>
          <h2 className="max-w-lg font-serif text-4xl leading-[1.12] sm:text-5xl md:text-6xl">
            Tradition, with a touch of <i className="text-[#8b4654]">you.</i>
          </h2>
          <p className="mt-6 max-w-md text-base leading-7 text-gray-600">
            Discover beautiful suits made for your everyday moments and
            your most special celebrations.
          </p>
          <a href="#shop" className="mt-8 w-fit bg-[#6e263c] px-7 py-4 text-xs font-semibold tracking-[0.14em] text-white transition-colors hover:bg-[#531b2d]">
            EXPLORE COLLECTION (अपना अंदाज़ चुनें)
          </a>
          <p className="mt-8 text-sm text-gray-500">
            Thoughtfully selected styles · Everyday elegance
          </p>
        </div>

        <div
          className="relative flex min-h-[420px] items-end overflow-hidden bg-[#6e263c] md:min-h-[530px]"
          onMouseEnter={() => setHeroHovered(true)}
          onMouseLeave={() => setHeroHovered(false)}
          onFocusCapture={() => setHeroFocused(true)}
          onBlurCapture={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              setHeroFocused(false);
            }
          }}
          role="region"
          aria-roledescription="carousel"
          aria-label="Apna Pitara collection highlights"
        >
          {failedHeroSlide === currentHeroSlide ? (
            <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#d9b9a5] via-[#9e6870] to-[#6e263c]">
              <span className="font-serif text-8xl text-white/25" aria-hidden="true">
                A
              </span>
            </div>
          ) : (
            <Image
              key={heroSlides[currentHeroSlide].image}
              src={heroSlides[currentHeroSlide].image}
              alt={`${heroSlides[currentHeroSlide].name} from the Apna Pitara collection`}
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className="hero-slide-image object-cover object-center"
              priority={currentHeroSlide === 0}
              onError={() => setFailedHeroSlide(currentHeroSlide)}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#27151b]/85 via-[#27151b]/15 to-[#27151b]/10" />
          
          <div className="relative z-10 w-full px-7 pb-9 text-white md:px-12 md:pb-12">
            <p className="text-[11px] tracking-[0.2em] text-white/85">
              MADE FOR YOUR EVERY MOMENT
            </p>
            <p className="mt-3 font-serif text-3xl md:text-5xl">
              Mera Mann, Meri Pasand
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="h-px w-9 bg-white/70" />
                <p className="text-[11px] tracking-[0.25em]">Mann Ki Pasand</p>
              </div>
              <div
                className="flex items-center gap-2"
                role="group"
                aria-label="Slideshow controls"
              >
                <button
                  type="button"
                  onClick={() =>
                    setCurrentHeroSlide(
                      (currentHeroSlide - 1 + heroSlides.length) %
                        heroSlides.length,
                    )
                  }
                  aria-label="Show previous collection photo"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/50 bg-black/20 text-lg text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  ‹
                </button>
                <div
                  className="flex items-center gap-1.5"
                  role="group"
                  aria-label="Choose a slide"
                >
                  {heroSlides.map((slide, index) => (
                    <button
                      key={slide.name}
                      type="button"
                      onClick={() => setCurrentHeroSlide(index)}
                      aria-label={`Show photo ${index + 1}: ${slide.name}`}
                      aria-pressed={currentHeroSlide === index}
                      className={`h-2 rounded-full transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                        currentHeroSlide === index
                          ? "w-5 bg-white"
                          : "w-2 bg-white/60 hover:bg-white"
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setCurrentHeroSlide(
                      (currentHeroSlide + 1) % heroSlides.length,
                    )
                  }
                  aria-label="Show next collection photo"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/50 bg-black/20 text-lg text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  ›
                </button>
                <button
                  type="button"
                  onClick={() => setHeroAutoplayPaused((paused) => !paused)}
                  aria-label={
                    heroAutoplayPaused ? "Play slideshow" : "Pause slideshow"
                  }
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/50 bg-black/20 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  {heroAutoplayPaused ? (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      className="h-4 w-4"
                      fill="currentColor"
                    >
                      <path d="M8 5v14l11-7L8 5Z" />
                    </svg>
                  ) : (
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      className="h-4 w-4"
                      fill="currentColor"
                    >
                      <path d="M7 5h4v14H7zM15 5h4v14h-4z" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-12">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            ["✿", "Everyday Elegance"],
            ["❋", "Festive Favourites"],
            ["♡", "Styles You’ll Love"],
            ["✧", "A Pitara of Choices"],
          ].map(([icon, label]) => (
            <div
              key={label}
              data-reveal="up"
              className="border border-[#eee3da] p-5 text-center"
            >
              <div className="text-2xl text-[#8b4654]">{icon}</div>
              <p className="mt-2 text-sm font-medium tracking-wide">{label}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="shop" className="mx-auto max-w-7xl px-5 py-10">
        <div data-reveal="up" className="text-center">
          <p className="text-[11px] font-semibold tracking-[0.2em] text-[#8b4654] sm:text-xs">HANDPICKED FOR YOU</p>
          <h2 className="mt-3 font-serif text-3xl leading-tight sm:text-4xl">Find your favourite</h2>
          <p className="mt-3 text-base text-gray-500">
            Styles for the moments that make you, you.
          </p>
        </div>

        <div className="my-8 flex flex-wrap justify-center gap-2">
          {categories.map((item) => (
            <button
              key={item}
              onClick={() => {
                setCategory(item);
                setVisibleCount(8);
              }}
              className={`rounded-full border px-5 py-2.5 text-sm ${
                category === item
                  ? "border-[#6e263c] bg-[#6e263c] text-white"
                  : "border-[#e5d8cf] bg-white"
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        <p className="mb-5 text-center text-sm text-gray-500" aria-live="polite">
          {catalogLoading
            ? "Loading styles..."
            : `Showing ${visibleProducts.length} of ${filteredProducts.length} styles`}
          {!catalogLoading && normalizedSearch && ` for “${searchQuery.trim()}”`}
        </p>
        {visibleProducts.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-6">
            {visibleProducts.map((product) => (
              <article key={product.name} data-reveal="up">
                <ProductImage
                  product={product}
                  isWishlisted={isWishlisted(product.name)}
                  onToggleWishlist={() => {
                    closeFloatingPanels();
                    toggleWishlist(product);
                  }}
                />
                <p className="mt-4 text-xs font-medium tracking-wide text-[#8b4654]">{product.category}</p>
                <h3 className="mt-1 text-base font-medium leading-snug sm:text-lg">
                  <button
                    type="button"
                    onClick={() => handleOpenProductDetails(product)}
                    className="text-left hover:text-[#6e263c] focus-visible:underline"
                  >
                    {product.name}
                  </button>
                </h3>
                <button
                  type="button"
                  onClick={() => handleOpenProductDetails(product)}
                  className="mt-1 text-left text-xs text-[#6e263c] underline underline-offset-4"
                >
                  View details &amp; photos
                </button>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="text-base font-semibold">₹{product.price}</span>
                  <span className="text-sm text-gray-400 line-through">
                    ₹{product.oldPrice}
                  </span>
                </div>
                <p
                  className={`mt-2 text-xs ${
                    product.inStock ? "text-green-700" : "text-red-700"
                  }`}
                >
                  {product.inStock ? "In stock" : "Out of stock"}
                </p>
                <div className="mt-4 grid gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddToCart(product)}
                    disabled={
                      !product.inStock ||
                      recentlyAddedProduct === product.name
                    }
                    aria-live="polite"
                    className="w-full border border-[#6e263c] py-3 text-xs font-semibold tracking-[0.1em] text-[#6e263c] transition-colors hover:bg-[#6e263c] hover:text-white disabled:cursor-not-allowed disabled:border-gray-300 disabled:text-gray-400 disabled:hover:bg-transparent disabled:hover:text-gray-400"
                  >
                    {!product.inStock
                      ? "OUT OF STOCK"
                      : recentlyAddedProduct === product.name
                        ? "ADDED TO BAG ✓"
                        : "ADD TO CART +"}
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
              </article>
            ))}
          </div>
        ) : catalogLoading ? null : (
          <div className="border border-[#eee3da] bg-white px-6 py-14 text-center">
            <p className="font-serif text-2xl text-[#6e263c]">No products found</p>
            <p className="mt-2 text-sm text-gray-500">
              Try another product name.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setCategory("All");
                setVisibleCount(8);
              }}
              className="mt-5 text-sm font-semibold text-[#6e263c] underline underline-offset-4"
            >
              Clear search and filters
            </button>
          </div>
        )}
        {visibleProducts.length < filteredProducts.length && (
          <div className="mt-10 text-center">
            <button
              onClick={() => setVisibleCount((count) => count + 8)}
              className="border border-[#6e263c] px-8 py-3 text-xs font-semibold tracking-widest text-[#6e263c] transition-colors hover:bg-[#6e263c] hover:text-white"
            >
              LOAD MORE (और दिखाएँ ↓)
            </button>
          </div>
        )}

      </section>
      <footer
        data-reveal="up"
        className="relative isolate overflow-hidden bg-[#4a1727] px-5 pb-5 pt-12 text-[#fff8f0] sm:px-8 sm:pt-14"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 left-2 hidden text-[#e58a98]/35 sm:block"
        >
          <FooterLotus className="h-20 w-24" />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 right-2 hidden -scale-x-100 text-[#e58a98]/35 sm:block"
        >
          <FooterLotus className="h-20 w-24" />
        </div>

        <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 gap-x-10 gap-y-10 sm:grid-cols-2 sm:gap-y-12 xl:grid-cols-[1.25fr_1fr_1fr_1fr] xl:gap-x-12">
          <section className="text-center sm:col-span-2 xl:col-span-1 xl:border-r xl:border-[#e58a98]/25 xl:pr-10">
            <FooterLotus className="mx-auto h-10 w-14 text-[#e58a98]" />
            <h2 className="mt-3 font-serif text-3xl tracking-wide text-[#fff8f0]">
              Mann Ki Pasand
            </h2>
            <div
              aria-hidden="true"
              className="mx-auto mt-3 h-px w-20 bg-[#e58a98]/70"
            />
            <p className="mt-4 text-sm leading-6 text-[#fff8f0]/70">
              Mann Ki Pasand brings together ethnic styles for women who love expressing themselves through what they wear.
            </p>
          </section>

          <section aria-labelledby="footer-help-heading">
            <h2
              id="footer-help-heading"
              className="flex items-center gap-2 font-serif text-xl text-[#fff8f0]"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-5 w-5 text-[#e58a98]"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M9.6 9a2.5 2.5 0 1 1 4.3 1.7c-1 .9-1.9 1.3-1.9 2.8M12 17h.01" />
              </svg>
              Help
            </h2>
            <nav aria-label="Help links" className="mt-4">
              {(
                [
                  { label: "FAQ", href: "/faq" },
                  { label: "Track Order", href: "/track-order" },
                  { label: "Shipping Policy", href: "/shipping-policy" },
                  { label: "Returns & Exchanges", href: "/returns-exchanges" },
                  { label: "Privacy Policy", href: "/privacy-policy" },
                  { label: "Terms of Service", href: "/terms-of-service" },
                ] satisfies FooterItem[]
              ).map((item) => (
                <FooterLink key={item.label} item={item} />
              ))}
            </nav>
          </section>

          <section aria-label="Contact and social media">
            <div>
              <h2 className="flex items-center gap-2 font-serif text-xl text-[#fff8f0]">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-5 w-5 text-[#e58a98]"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="3" y="5" width="18" height="14" rx="1.5" />
                  <path d="m4 7 8 6 8-6" />
                </svg>
                Contact
              </h2>
              <div className="mt-4">
                <FooterLink
                  item={{ label: "Write to us", href: "/contact-us" }}
                />
              </div>
            </div>

            <div className="mt-6 border-t border-[#e58a98]/25 pt-5">
              <h2 className="font-serif text-xl text-[#fff8f0]">Follow us</h2>
              <div className="mt-4 flex gap-3">
                <span
                  role="img"
                  aria-label="Instagram profile link is not configured"
                  title="Instagram profile link not configured"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-[#e58a98]/50 bg-[#e58a98]/10 text-[#f3b2bd]"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="h-5 w-5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <rect x="3" y="3" width="18" height="18" rx="5" />
                    <circle cx="12" cy="12" r="4" />
                    <circle cx="17.5" cy="6.8" r="1" fill="currentColor" stroke="none" />
                  </svg>
                </span>
                <span
                  role="img"
                  aria-label="Facebook profile link is not configured"
                  title="Facebook profile link not configured"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-[#e58a98]/50 bg-[#e58a98]/10 text-[#f3b2bd]"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="h-5 w-5"
                    fill="currentColor"
                  >
                    <path d="M13.5 21v-8h2.7l.4-3h-3.1V8.1c0-.9.3-1.5 1.6-1.5h1.7V3.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3V10H7.3v3h2.8v8h3.4Z" />
                  </svg>
                </span>
                <span
                  role="img"
                  aria-label="YouTube profile link is not configured"
                  title="YouTube profile link not configured"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-[#e58a98]/50 bg-[#e58a98]/10 text-[#f3b2bd]"
                >
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    className="h-5 w-5"
                    fill="currentColor"
                  >
                    <path d="M23 7.2a3 3 0 0 0-2.1-2.1C19.1 4.6 12 4.6 12 4.6s-7.1 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12a31 31 0 0 0 .5 4.8 3 3 0 0 0 2.1 2.1c1.8.5 8.9.5 8.9.5s7.1 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8ZM9.7 15.4V8.6l5.9 3.4-5.9 3.4Z" />
                  </svg>
                </span>
              </div>
              <p className="mt-3 text-xs leading-5 text-[#fff8f0]/50">
                Social profile links are not configured.
              </p>
            </div>
          </section>

          <section aria-labelledby="footer-profile-heading">
            <h2
              id="footer-profile-heading"
              className="flex items-center gap-2 font-serif text-xl text-[#fff8f0]"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-5 w-5 text-[#e58a98]"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="8" r="3.5" />
                <path d="M5 20a7 7 0 0 1 14 0" />
              </svg>
              My Profile
            </h2>
            <nav aria-label="Profile links" className="mt-4">
              {(
                [
                  { label: "My account", href: "/account/login?next=%2F" },
                  { label: "Track Order", href: "/track-order" },
                  { label: "Return & Cancellation", href: "/returns-exchanges" },
                  { label: "My cart", href: "/cart" },
                  { label: "Wishlist", href: "/wishlist" },
                  { label: "Order history" },
                ] satisfies FooterItem[]
              ).map((item) => (
                <FooterLink key={item.label} item={item} />
              ))}
            </nav>
          </section>
        </div>

        <div className="relative z-10 mx-auto mt-10 flex max-w-7xl flex-col items-center justify-between gap-4 border-t border-[#e58a98]/30 px-2 pt-5 text-center sm:flex-row sm:px-20 sm:text-left">
          <p className="text-xs leading-5 text-[#fff8f0]/60">
            © 2027 Mann Ki Pasand. All rights reserved.
          </p>
          
        </div>
      </footer>
    </main>
  );
}