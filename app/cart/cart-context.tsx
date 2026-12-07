"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type CartProduct = {
  name: string;
  price: number;
  oldPrice: number;
  category: string;
  color: string;
  image: string;
  images?: string[];
  inStock: boolean;
};

export type CartItem = {
  product: CartProduct;
  quantity: number;
};

type CartContextValue = {
  items: CartItem[];
  itemCount: number;
  storageError: string | null;
  wishlist: CartProduct[];
  wishlistCount: number;
  wishlistError: string | null;
  buyNowProduct: CartProduct | null;
  buyNowReady: boolean;
  selectedProduct: CartProduct | null;
  selectedProductReady: boolean;
  addToCart: (product: CartProduct) => void;
  increaseQuantity: (productName: string) => void;
  decreaseQuantity: (productName: string) => void;
  removeItem: (productName: string) => void;
  toggleWishlist: (product: CartProduct) => void;
  isWishlisted: (productName: string) => boolean;
  startBuyNow: (product: CartProduct) => void;
  clearBuyNow: () => void;
  openProductDetails: (product: CartProduct) => void;
};

const CART_STORAGE_KEY = "apna-pitara-cart-v1";
const WISHLIST_STORAGE_KEY = "apna-pitara-wishlist-v1";
const BUY_NOW_STORAGE_KEY = "apna-pitara-buy-now-v1";
const DETAILS_PRODUCT_STORAGE_KEY = "apna-pitara-details-product-v1";
const CartContext = createContext<CartContextValue | null>(null);

export function productSlug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function isCartProduct(value: unknown): value is CartProduct {
  if (typeof value !== "object" || value === null) return false;

  const product = value as Record<string, unknown>;
  return (
    typeof product.name === "string" &&
    product.name.length > 0 &&
    typeof product.price === "number" &&
    Number.isFinite(product.price) &&
    product.price >= 0 &&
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

function isCartItem(value: unknown): value is CartItem {
  if (typeof value !== "object" || value === null) return false;

  const item = value as Record<string, unknown>;
  return (
    isCartProduct(item.product) &&
    typeof item.quantity === "number" &&
    Number.isSafeInteger(item.quantity) &&
    item.quantity > 0
  );
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [wishlist, setWishlist] = useState<CartProduct[]>([]);
  const [wishlistLoaded, setWishlistLoaded] = useState(false);
  const [wishlistError, setWishlistError] = useState<string | null>(null);
  const [buyNowProduct, setBuyNowProduct] = useState<CartProduct | null>(null);
  const [buyNowLoaded, setBuyNowLoaded] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<CartProduct | null>(null);
  const [selectedProductLoaded, setSelectedProductLoaded] = useState(false);

  useEffect(() => {
    let isCancelled = false;

    async function loadCart() {
      await Promise.resolve();
      try {
        const savedCart = window.localStorage.getItem(CART_STORAGE_KEY);
        if (savedCart) {
          const parsedCart: unknown = JSON.parse(savedCart);
          if (!Array.isArray(parsedCart) || !parsedCart.every(isCartItem)) {
            throw new Error("Saved cart data has an invalid format.");
          }
          if (!isCancelled) setItems(parsedCart);
        }
      } catch (error) {
        console.error("Could not load the saved cart.", error);
        if (!isCancelled) {
          setStorageError(
            "Your saved cart could not be loaded. You can still add items during this visit.",
          );
        }
      } finally {
        if (!isCancelled) setIsLoaded(true);
      }
    }

    void loadCart();
    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    let isCancelled = false;

    async function loadSelectedProduct() {
      await Promise.resolve();
      try {
        const savedProduct = window.sessionStorage.getItem(
          DETAILS_PRODUCT_STORAGE_KEY,
        );
        if (savedProduct) {
          const parsedProduct: unknown = JSON.parse(savedProduct);
          if (!isCartProduct(parsedProduct)) {
            throw new Error("Saved product details data has an invalid format.");
          }
          if (!isCancelled) setSelectedProduct(parsedProduct);
        }
      } catch (error) {
        console.error("Could not load the selected product details.", error);
        if (!isCancelled) {
          setStorageError("The selected product details could not be restored.");
        }
      } finally {
        if (!isCancelled) setSelectedProductLoaded(true);
      }
    }

    void loadSelectedProduct();
    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    let isCancelled = false;

    async function loadWishlist() {
      await Promise.resolve();
      try {
        const savedWishlist = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
        if (savedWishlist) {
          const parsedWishlist: unknown = JSON.parse(savedWishlist);
          if (!Array.isArray(parsedWishlist) || !parsedWishlist.every(isCartProduct)) {
            throw new Error("Saved wishlist data has an invalid format.");
          }
          if (!isCancelled) setWishlist(parsedWishlist);
        }
      } catch (error) {
        console.error("Could not load the saved wishlist.", error);
        if (!isCancelled) {
          setWishlistError(
            "Your saved wishlist could not be loaded. You can still save items during this visit.",
          );
        }
      } finally {
        if (!isCancelled) setWishlistLoaded(true);
      }
    }

    void loadWishlist();
    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!wishlistLoaded) return;
    let isCancelled = false;

    async function saveWishlist() {
      await Promise.resolve();
      try {
        window.localStorage.setItem(
          WISHLIST_STORAGE_KEY,
          JSON.stringify(wishlist),
        );
      } catch (error) {
        console.error("Could not save the wishlist.", error);
        if (!isCancelled) {
          setWishlistError(
            "Your wishlist could not be saved in this browser. It may not be available after a refresh.",
          );
        }
      }
    }

    void saveWishlist();
    return () => {
      isCancelled = true;
    };
  }, [wishlistLoaded, wishlist]);

  useEffect(() => {
    let isCancelled = false;

    async function loadBuyNowProduct() {
      await Promise.resolve();
      try {
        const savedProduct = window.sessionStorage.getItem(BUY_NOW_STORAGE_KEY);
        if (savedProduct) {
          const parsedProduct: unknown = JSON.parse(savedProduct);
          if (!isCartProduct(parsedProduct)) {
            throw new Error("Saved Buy Now product has an invalid format.");
          }
          if (!isCancelled) setBuyNowProduct(parsedProduct);
        }
      } catch (error) {
        console.error("Could not load the saved Buy Now product.", error);
        if (!isCancelled) {
          setStorageError(
            "Your single-item purchase preview could not be restored.",
          );
        }
      } finally {
        if (!isCancelled) setBuyNowLoaded(true);
      }
    }

    void loadBuyNowProduct();
    return () => {
      isCancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    let isCancelled = false;

    async function saveCart() {
      await Promise.resolve();
      try {
        window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
      } catch (error) {
        console.error("Could not save the cart.", error);
        if (!isCancelled) {
          setStorageError(
            "Your cart could not be saved in this browser. It may not be available after a refresh.",
          );
        }
      }
    }

    void saveCart();
    return () => {
      isCancelled = true;
    };
  }, [isLoaded, items]);

  const addToCart = useCallback((product: CartProduct) => {
    if (!product.inStock) {
      console.error(`Cannot add out-of-stock product "${product.name}" to cart.`);
      return;
    }

    setStorageError(null);
    setItems((currentItems) => {
      const existingItem = currentItems.find(
        (item) => item.product.name === product.name,
      );

      if (!existingItem) {
        return [...currentItems, { product, quantity: 1 }];
      }

      if (existingItem.quantity === Number.MAX_SAFE_INTEGER) {
        return currentItems;
      }

      return currentItems.map((item) =>
        item.product.name === product.name
          ? { ...item, quantity: item.quantity + 1 }
          : item,
      );
    });
  }, []);

  const increaseQuantity = useCallback((productName: string) => {
    setStorageError(null);
    setItems((currentItems) =>
      currentItems.map((item) =>
        item.product.name === productName &&
        item.quantity < Number.MAX_SAFE_INTEGER
          ? { ...item, quantity: item.quantity + 1 }
          : item,
      ),
    );
  }, []);

  const decreaseQuantity = useCallback((productName: string) => {
    setStorageError(null);
    setItems((currentItems) =>
      currentItems.map((item) =>
        item.product.name === productName && item.quantity > 1
          ? { ...item, quantity: item.quantity - 1 }
          : item,
      ),
    );
  }, []);

  const removeItem = useCallback((productName: string) => {
    setStorageError(null);
    setItems((currentItems) =>
      currentItems.filter((item) => item.product.name !== productName),
    );
  }, []);

  const toggleWishlist = useCallback((product: CartProduct) => {
    setWishlistError(null);
    setWishlist((currentWishlist) =>
      currentWishlist.some((item) => item.name === product.name)
        ? currentWishlist.filter((item) => item.name !== product.name)
        : [...currentWishlist, product],
    );
  }, []);

  const isWishlisted = useCallback(
    (productName: string) =>
      wishlist.some((product) => product.name === productName),
    [wishlist],
  );

  const startBuyNow = useCallback((product: CartProduct) => {
    if (!product.inStock) {
      console.error(`Cannot buy out-of-stock product "${product.name}".`);
      return;
    }
    setStorageError(null);
    try {
      window.sessionStorage.setItem(
        BUY_NOW_STORAGE_KEY,
        JSON.stringify(product),
      );
    } catch (error) {
      console.error("Could not save the Buy Now product.", error);
      setStorageError(
        "Your single-item purchase preview may not be available after a refresh.",
      );
    }
    setBuyNowProduct(product);
  }, []);

  const clearBuyNow = useCallback(() => {
    try {
      window.sessionStorage.removeItem(BUY_NOW_STORAGE_KEY);
    } catch (error) {
      console.error("Could not clear the Buy Now product.", error);
      setStorageError(
        "The single-item purchase preview could not be cleared from this browser.",
      );
    }
    setBuyNowProduct(null);
  }, []);

  const openProductDetails = useCallback((product: CartProduct) => {
    try {
      window.sessionStorage.setItem(
        DETAILS_PRODUCT_STORAGE_KEY,
        JSON.stringify(product),
      );
    } catch (error) {
      console.error("Could not save the selected product details.", error);
      setStorageError("Product details may not be available after a refresh.");
    }
    setSelectedProduct(product);
  }, []);

  const itemCount = items.reduce((total, item) => total + item.quantity, 0);
  const wishlistCount = wishlist.length;
  const value = useMemo(
    () => ({
      items,
      itemCount,
      storageError,
      wishlist,
      wishlistCount,
      wishlistError,
      buyNowProduct,
      buyNowReady: buyNowLoaded,
      selectedProduct,
      selectedProductReady: selectedProductLoaded,
      addToCart,
      increaseQuantity,
      decreaseQuantity,
      removeItem,
      toggleWishlist,
      isWishlisted,
      startBuyNow,
      clearBuyNow,
      openProductDetails,
    }),
    [
      items,
      itemCount,
      storageError,
      wishlist,
      wishlistCount,
      wishlistError,
      buyNowProduct,
      buyNowLoaded,
      selectedProduct,
      selectedProductLoaded,
      addToCart,
      increaseQuantity,
      decreaseQuantity,
      removeItem,
      toggleWishlist,
      isWishlisted,
      startBuyNow,
      clearBuyNow,
      openProductDetails,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error("useCart must be used inside CartProvider.");
  }
  return context;
}
