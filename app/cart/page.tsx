"use client";

import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { useCart, type CartItem } from "./cart-context";

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const indianStates = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Andaman and Nicobar Islands",
  "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Lakshadweep",
  "Puducherry",
];

type DeliveryAddress = {
  firstName: string;
  lastName: string;
  mobile: string;
  state: string;
  district: string;
  pincode: string;
  town: string;
  locality: string;
};

type PostOffice = {
  Name: string;
  District: string;
  State: string;
  Block: string;
};

type PostalLookupResponse = {
  Status: string;
  PostOffice: PostOffice[] | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isPostOffice(value: unknown): value is PostOffice {
  return (
    isRecord(value) &&
    typeof value.Name === "string" &&
    typeof value.District === "string" &&
    typeof value.State === "string" &&
    typeof value.Block === "string"
  );
}

function isPostalLookupEntry(value: unknown): value is PostalLookupResponse {
  if (!isRecord(value) || typeof value.Status !== "string") return false;
  return (
    value.PostOffice === null ||
    (Array.isArray(value.PostOffice) && value.PostOffice.every(isPostOffice))
  );
}

function isPostalLookupResponse(
  value: unknown,
): value is PostalLookupResponse[] {
  return (
    Array.isArray(value) &&
    value.every(isPostalLookupEntry)
  );
}

function subscribeToLocation(callback: () => void) {
  window.addEventListener("popstate", callback);
  return () => window.removeEventListener("popstate", callback);
}

function getResumeCheckoutFromLocation() {
  return new URLSearchParams(window.location.search).get("checkout") === "1";
}

function getSinglePurchaseFromLocation() {
  return new URLSearchParams(window.location.search).get("purchase") === "single";
}

function CartProductImage({ item }: { item: CartItem }) {
  const [hasError, setHasError] = useState(false);

  return (
    <div
      className="relative aspect-[3/4] w-24 shrink-0 overflow-hidden sm:w-32"
      style={{ backgroundColor: item.product.color }}
    >
      {hasError ? (
        <div
          className="flex h-full items-center justify-center px-2 text-center text-xs text-[#6e263c]"
          role="img"
          aria-label={`${item.product.name} image unavailable`}
        >
          Image unavailable
        </div>
      ) : (
        <Image
          src={item.product.image}
          alt={item.product.name}
          fill
          sizes="(max-width: 640px) 96px, 128px"
          className="object-cover"
          onError={() => setHasError(true)}
        />
      )}
    </div>
  );
}

export default function CartPage() {
  const router = useRouter();
  const resumeCheckout = useSyncExternalStore(
    subscribeToLocation,
    getResumeCheckoutFromLocation,
    () => false,
  );
  const singlePurchase = useSyncExternalStore(
    subscribeToLocation,
    getSinglePurchaseFromLocation,
    () => false,
  );
  const {
    items,
    storageError,
    buyNowProduct,
    buyNowReady,
    increaseQuantity,
    decreaseQuantity,
    removeItem,
    clearBuyNow,
  } = useCart();
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const checkoutShown = checkoutOpen || resumeCheckout;
  const checkoutReturnPath = singlePurchase
    ? "/cart?checkout=1&purchase=single"
    : "/cart?checkout=1";
  const checkoutItems: CartItem[] = singlePurchase
    ? buyNowProduct
      ? [{ product: buyNowProduct, quantity: 1 }]
      : []
    : items;
  const [addressExpanded, setAddressExpanded] = useState(true);
  const [deliveryAddress, setDeliveryAddress] = useState<DeliveryAddress>({
    firstName: "",
    lastName: "",
    mobile: "",
    state: "",
    district: "",
    pincode: "",
    town: "",
    locality: "",
  });
  const [postOffices, setPostOffices] = useState<PostOffice[]>([]);
  const [selectedPostOffice, setSelectedPostOffice] = useState("");
  const [postalLookupMessage, setPostalLookupMessage] = useState("");
  const [postalLookupLoading, setPostalLookupLoading] = useState(false);
  const [addressSaved, setAddressSaved] = useState(false);
  const [profileLoadError, setProfileLoadError] = useState("");
  const [paymentStage, setPaymentStage] = useState<
    "cart" | "payment" | "submitted"
  >("cart");
  const [orderReference, setOrderReference] = useState("");
  const [paymentQr, setPaymentQr] = useState<string | null>(null);
  const [paymentQrError, setPaymentQrError] = useState<string | null>(null);
  const subtotal = checkoutItems.reduce(
    (total, item) => total + item.product.price * item.quantity,
    0,
  );
  const paymentUri = orderReference
    ? `upi://pay?${new URLSearchParams({
        pa: "druhal@okhdfcbank",
        pn: "Apna Pitara",
        am: subtotal.toFixed(2),
        cu: "INR",
        tn: `Order ${orderReference}`,
        tr: orderReference,
      }).toString()}`
    : "";
  const paymentShareUrl = `https://wa.me/?text=${encodeURIComponent(
    `Hi Apna Pitara, I have completed UPI payment for order ${orderReference} of ${currency.format(subtotal)}. Please verify it.`,
  )}`;

  useEffect(() => {
    if (!checkoutShown) return;

    let isCancelled = false;
    void fetch("/api/customer/profile", { cache: "no-store" })
      .then(async (response) => {
        const payload: unknown = await response.json();
        if (response.status === 401) {
          router.replace(
            `/account/login?next=${encodeURIComponent(checkoutReturnPath)}`,
          );
          return;
        }
        if (!response.ok) {
          const message =
            isRecord(payload) && typeof payload.message === "string"
              ? payload.message
              : "Your saved customer details could not be loaded.";
          throw new Error(message);
        }
        if (!isRecord(payload) || !isRecord(payload.data)) {
          throw new Error("The customer profile response was invalid.");
        }

        const profile = payload.data.profile;
        if (payload.data.hasProfile && isRecord(profile) && !isCancelled) {
          setDeliveryAddress({
            firstName: typeof profile.firstName === "string" ? profile.firstName : "",
            lastName: typeof profile.lastName === "string" ? profile.lastName : "",
            mobile: typeof profile.mobile === "string" ? profile.mobile : "",
            state: typeof profile.state === "string" ? profile.state : "",
            district: typeof profile.district === "string" ? profile.district : "",
            pincode: typeof profile.pincode === "string" ? profile.pincode : "",
            town: typeof profile.town === "string" ? profile.town : "",
            locality: typeof profile.locality === "string" ? profile.locality : "",
          });
        }
      })
      .catch((error: unknown) => {
        if (isCancelled) return;
        console.error("Could not load the customer delivery details.", error);
        setProfileLoadError(
          error instanceof Error
            ? error.message
            : "Your saved customer details could not be loaded.",
        );
      });

    return () => {
      isCancelled = true;
    };
  }, [checkoutShown, checkoutReturnPath, router]);

  useEffect(() => {
    if (paymentStage !== "payment" || !paymentUri) return;

    let isCancelled = false;
    void QRCode.toDataURL(paymentUri, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 280,
    })
      .then((dataUrl) => {
        if (!isCancelled) setPaymentQr(dataUrl);
      })
      .catch((error: unknown) => {
        console.error("Could not generate the UPI payment QR code.", error);
        if (!isCancelled) {
          setPaymentQrError(
            "The payment QR code could not be generated. Please try again.",
          );
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [paymentStage, paymentUri]);

  useEffect(() => {
    if (deliveryAddress.pincode.length !== 6) return;

    const abortController = new AbortController();
    const timeoutId = window.setTimeout(async () => {
      setPostalLookupLoading(true);
      setPostalLookupMessage("");

      try {
        const response = await fetch(
          `https://api.postalpincode.in/pincode/${deliveryAddress.pincode}`,
          { signal: abortController.signal },
        );
        if (!response.ok) {
          throw new Error(`Postal lookup failed with status ${response.status}.`);
        }

        const result: unknown = await response.json();
        if (!isPostalLookupResponse(result)) {
          throw new Error("Postal lookup returned an unexpected response.");
        }

        const offices = result.flatMap((entry) =>
          entry.Status === "Success" && entry.PostOffice
            ? entry.PostOffice
            : [],
        );
        if (offices.length === 0) {
          setPostOffices([]);
          setSelectedPostOffice("");
          setPostalLookupMessage(
            "No area found for this PIN code. Check the number or enter the address manually.",
          );
          return;
        }

        setPostOffices(offices);
        setSelectedPostOffice("0");
        setDeliveryAddress((current) => ({
          ...current,
          state: offices[0].State,
          district: offices[0].District,
          town:
            offices[0].Block && offices[0].Block !== "NA"
              ? offices[0].Block
              : current.town,
          locality: offices[0].Name,
        }));
        setPostalLookupMessage(
          `Found ${offices.length} area${offices.length === 1 ? "" : "s"} for this PIN code.`,
        );
      } catch (error) {
        if (abortController.signal.aborted) return;
        console.error("Could not look up the delivery PIN code.", error);
        setPostOffices([]);
        setSelectedPostOffice("");
        setPostalLookupMessage(
          "Area lookup is unavailable right now. You can still enter your address manually.",
        );
      } finally {
        if (!abortController.signal.aborted) {
          setPostalLookupLoading(false);
        }
      }
    }, 350);

    return () => {
      window.clearTimeout(timeoutId);
      abortController.abort();
    };
  }, [deliveryAddress.pincode]);

  function updateAddress<Field extends keyof DeliveryAddress>(
    field: Field,
    value: DeliveryAddress[Field],
  ) {
    setAddressSaved(false);
    if (field === "pincode") {
      setPostOffices([]);
      setSelectedPostOffice("");
      setPostalLookupMessage("");
      setPostalLookupLoading(false);
    }
    setDeliveryAddress((current) => ({ ...current, [field]: value }));
  }

  function handlePostOfficeChange(value: string) {
    setSelectedPostOffice(value);
    const office = postOffices[Number(value)];
    if (!office) return;

    setAddressSaved(false);
    setDeliveryAddress((current) => ({
      ...current,
      state: office.State,
      district: office.District,
      town: office.Block && office.Block !== "NA" ? office.Block : current.town,
      locality: office.Name,
    }));
  }

  function handleAddressSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAddressSaved(true);
    setAddressExpanded(false);
  }

  function handlePayNow() {
    setOrderReference(`AP${Date.now().toString().slice(-8)}`);
    setPaymentQr(null);
    setPaymentQrError(null);
    setPaymentStage("payment");
  }

  function handlePaymentConfirmation() {
    setPaymentStage("submitted");
  }

  async function handleProceedToCheckout() {
    setProfileLoadError("");
    try {
      const { data, error } = await createSupabaseBrowserClient().auth.getSession();
      if (error) throw error;
      if (!data.session) {
        router.push(
          `/account/login?next=${encodeURIComponent(checkoutReturnPath)}`,
        );
        return;
      }

      setCheckoutOpen(true);
      window.setTimeout(() => {
        document
          .getElementById("delivery-address")
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 0);
    } catch (error) {
      console.error("Could not verify the customer session for checkout.", error);
      setProfileLoadError(
        "Your sign-in could not be checked. Please refresh the page and try again.",
      );
    }
  }

  return (
    <main
      className={
        paymentStage === "submitted"
          ? "payment-confirmation-page relative isolate flex h-svh items-center justify-center overflow-hidden px-3 py-2 text-[#30251f] sm:px-5"
          : "min-h-screen bg-[#fffdf9] px-4 py-8 text-[#30251f] sm:px-6 sm:py-12"
      }
    >
      {paymentStage === "submitted" && (
        <div
          aria-hidden="true"
          className="payment-confirmation-backdrop pointer-events-none absolute inset-0 z-0 overflow-hidden"
        >
          <Image
            src="/apna-pitara-logo.png"
            alt=""
            fill
            priority
            sizes="100vw"
            className="payment-confirmation-logo object-contain"
          />
        </div>
      )}
      <div
        className={`relative z-10 mx-auto w-full max-w-5xl ${
          paymentStage === "submitted"
            ? "payment-confirmation-card shrink-0"
            : ""
        }`}
      >
        {paymentStage !== "submitted" && (
          <>
            <Link
              href="/"
              onClick={singlePurchase ? clearBuyNow : undefined}
              className="text-sm font-medium text-[#6e263c] underline underline-offset-4"
            >
              &larr; Back to home
            </Link>

            <h1 className="mt-6 font-serif text-3xl text-[#6e263c] sm:text-4xl">
              {singlePurchase ? "Complete your order" : "Your shopping bag"}
            </h1>
          </>
        )}

        {storageError && (
          <p
            role="alert"
            className="mt-5 border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            {storageError}
          </p>
        )}
        {profileLoadError && (
          <p
            role="alert"
            className="mt-5 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {profileLoadError}
          </p>
        )}

        {paymentStage === "payment" ? (
          <section className="mt-8 border border-[#eee3da] bg-white p-5 text-center sm:p-8">
            <h2 className="font-serif text-2xl text-[#6e263c] sm:text-3xl">
              Complete your UPI payment
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-gray-600">
              Scan this QR code with any UPI app and pay the exact order total.
            </p>
            <p className="mt-5 text-2xl font-semibold">
              {currency.format(subtotal)}
            </p>
            <p className="mt-2 text-sm text-gray-600">
              UPI ID:{" "}
              <span className="font-semibold text-[#30251f]">
                druhal@okhdfcbank
              </span>
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Order reference: {orderReference}
            </p>

            {paymentQr ? (
              <Image
                src={paymentQr}
                alt={`UPI payment QR code for ${currency.format(subtotal)}`}
                width={280}
                height={280}
                unoptimized
                className="mx-auto mt-6 h-64 w-64 border border-[#eee3da] p-2"
              />
            ) : paymentQrError ? (
              <p
                className="mx-auto mt-6 max-w-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
                role="alert"
              >
                {paymentQrError} You can still pay {currency.format(subtotal)}{" "}
                to druhal@okhdfcbank using your UPI app.
              </p>
            ) : (
              <p className="mt-8 text-sm text-gray-600" role="status">
                Preparing your secure payment QR…
              </p>
            )}

            <a
              href={paymentUri}
              aria-label={`Pay ${currency.format(subtotal)} using UPI`}
              className="mx-auto mt-5 inline-flex border border-[#6e263c] px-5 py-3 text-xs font-semibold tracking-widest text-[#6e263c] transition-colors hover:bg-[#f4e9df]"
            >
              PAY USING UPI
            </a>

            <p className="mx-auto mt-5 max-w-xl text-xs leading-5 text-gray-500">
              On a device with a UPI app or payment-link handler installed, this
              opens that app with the payment details filled in. Approve the
              payment there, then return here. Payment must still be verified
              separately.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => setPaymentStage("cart")}
                className="border border-[#e5d8cf] px-5 py-3 text-xs font-semibold tracking-widest text-[#6e263c] transition-colors hover:bg-[#f9f4ef]"
              >
                BACK TO ADDRESS
              </button>
              <button
                type="button"
                onClick={handlePaymentConfirmation}
                className="bg-[#6e263c] px-5 py-3 text-xs font-semibold tracking-widest text-white transition-colors hover:bg-[#531b2d]"
              >
                I HAVE PAID(मैंने पेमेंट कर दिया है)
              </button>
            </div>
          </section>
        ) : paymentStage === "submitted" ? (
          <section className="payment-confirmation-panel overflow-hidden rounded-lg border border-[#eee3da] bg-white shadow-sm">
            <header className="payment-confirmation-header px-5 pb-5 pt-7 text-center sm:px-8 sm:pt-8">
              <div className="payment-confirmation-clock relative mx-auto flex h-[4.5rem] w-[4.5rem] items-center justify-center rounded-full bg-[#fff2c9] text-[#30251f]">
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-10 w-10"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="12" r="8.5" />
                  <path d="M12 7v5h4" />
                </svg>
                <span className="absolute -right-3 top-2 h-0.5 w-2.5 rotate-[-40deg] bg-[#8b461e]" />
                <span className="absolute -right-4 top-6 h-0.5 w-2.5 rotate-[-10deg] bg-[#8b461e]" />
                <span className="absolute -right-3 top-10 h-0.5 w-2.5 rotate-[25deg] bg-[#8b461e]" />
              </div>
              <h2 className="payment-confirmation-title mt-2 font-serif text-2xl font-bold text-[#8e123b] sm:text-3xl">
                Payment Verification Pending
              </h2>
              <p className="payment-confirmation-thanks mt-1 font-serif text-base font-semibold text-[#514a55] sm:text-lg">
                Thank you for shopping with Apna Pitara!
              </p>
              <p className="payment-confirmation-description mx-auto mt-1 max-w-2xl text-sm leading-5 text-gray-600">
                Your payment confirmation is awaiting manual verification. We
                will confirm your order once we verify that the amount has been
                received.
              </p>
            </header>

            <div className="payment-confirmation-content grid gap-4 px-5 pb-5 sm:px-8 md:grid-cols-[1.2fr_0.95fr]">
              <dl
                id="order-status"
                className="payment-confirmation-order rounded-lg border border-[#eee3da] px-4 sm:px-5"
              >
                <div className="payment-confirmation-row flex min-h-[3.5rem] items-center gap-4 border-b border-[#eee3da] py-2.5">
                  <span className="payment-confirmation-badge flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#fbf0ed] text-[#873c2c]">
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="6" y="3.5" width="12" height="17" rx="1.5" />
                      <path d="M9 8h6M9 12h6M9 16h4" />
                    </svg>
                  </span>
                  <dt className="flex-1 text-sm text-gray-600">Order ID</dt>
                  <dd className="text-sm font-semibold text-[#171717]">{orderReference}</dd>
                </div>
                <div className="payment-confirmation-row flex min-h-[3.5rem] items-center gap-4 border-b border-[#eee3da] py-2.5">
                  <span className="payment-confirmation-badge flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#fbf0ed] text-[#873c2c]">
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M16 7H8m0 0 3-3M8 7l3 3m-3 4h8m0 0-3-3m3 3-3 3" />
                      <path d="M5 4h14v16H5z" />
                    </svg>
                  </span>
                  <dt className="flex-1 text-sm text-gray-600">Order Amount</dt>
                  <dd className="font-serif text-xl font-bold text-[#8e123b]">{currency.format(subtotal)}</dd>
                </div>
                <div className="payment-confirmation-row flex min-h-[3.5rem] items-center gap-4 border-b border-[#eee3da] py-2.5">
                  <span className="payment-confirmation-badge flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#fbf0ed] text-[#873c2c]">
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3.5" y="5" width="17" height="14" rx="2" />
                      <path d="M3.5 9h17m-12 5h3" />
                    </svg>
                  </span>
                  <dt className="flex-1 text-sm text-gray-600">Payment Status</dt>
                  <dd className="inline-flex items-center gap-2 rounded-lg bg-[#fff3ce] px-3 py-2 text-xs font-semibold text-[#744115]">
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="9" />
                      <path d="M12 7v5l3 2" />
                    </svg>
                    Pending verification
                  </dd>
                </div>
                <div className="payment-confirmation-row flex min-h-[3.5rem] items-center gap-4 py-2.5">
                  <span className="payment-confirmation-badge flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#fbf0ed] text-[#873c2c]">
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
                      <path d="m4.5 7.7 7.5 4.4 7.5-4.4M12 12v8.5m-4-15 8 4.5" />
                    </svg>
                  </span>
                  <dt className="flex-1 text-sm text-gray-600">Order Status</dt>
                  <dd className="inline-flex items-center gap-2 rounded-lg bg-[#ffe0e0] px-3 py-2 text-xs font-semibold text-[#30251f]">
                    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="9" />
                      <path d="M12 7v5m0 4h.01" />
                    </svg>
                    Not confirmed
                  </dd>
                </div>
              </dl>

              <div className="space-y-3">
                <div className="payment-confirmation-next rounded-lg bg-[#fff5f4] p-4">
                  <h3 className="font-serif text-base font-bold text-[#8e123b]">
                    What happens next?
                  </h3>
                  <ol className="payment-confirmation-steps mt-2 space-y-2.5">
                    <li className="flex gap-3 text-xs leading-4 text-gray-600">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e997a1] text-sm font-semibold text-white">1</span>
                      <span>We will check your UPI payment in our account.</span>
                    </li>
                    <li className="flex gap-3 text-xs leading-4 text-gray-600">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e997a1] text-sm font-semibold text-white">2</span>
                      <span>Once verified, we will confirm your order and update its status.</span>
                    </li>
                    <li className="flex gap-3 text-xs leading-4 text-gray-600">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#e997a1] text-sm font-semibold text-white">3</span>
                      <span>You will receive an order confirmation from Apna Pitara.</span>
                    </li>
                  </ol>
                </div>
                <div className="payment-confirmation-tip flex gap-3 rounded-lg bg-[#fff8e4] p-3.5">
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="mt-0.5 h-7 w-7 shrink-0 text-[#9b5b13]" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M9 18h6m-5 3h4m-2-20a7 7 0 0 0-4 12.7c.8.6 1 1.2 1 2.3h6c0-1.1.2-1.7 1-2.3A7 7 0 0 0 12 1Z" />
                  </svg>
                  <div>
                    <h3 className="font-serif text-sm font-bold text-[#8e123b]">
                      Keep your transaction details handy
                    </h3>
                    <p className="mt-1 text-xs leading-4 text-gray-600">
                      If needed, share your UPI transaction reference (UTR) with
                      us on WhatsApp for faster verification.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="payment-confirmation-actions flex flex-col justify-center gap-3 px-5 pb-6 sm:flex-row sm:px-8">
              <Link
                href="/"
                onClick={singlePurchase ? clearBuyNow : undefined}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-[#8e123b] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#6e263c]"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m3 11 9-8 9 8M5.5 9v11h5v-6h3v6h5V9" />
                </svg>
                Continue Shopping
              </Link>
              <a
                href="#order-status"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-[#a84b67] px-5 py-3 text-sm font-semibold text-[#8e123b] transition-colors hover:bg-[#fff5f4]"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" />
                  <path d="m4.5 7.7 7.5 4.4 7.5-4.4M12 12v9" />
                </svg>
                Track Order
              </a>
              <a
                href={paymentShareUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-[#a84b67] px-5 py-3 text-sm font-semibold text-[#8e123b] transition-colors hover:bg-[#fff5f4]"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 text-[#25a95a]" fill="currentColor">
                  <path d="M12.04 2a9.9 9.9 0 0 0-8.5 15l-1.3 4.7 4.8-1.3A9.9 9.9 0 1 0 12.04 2Zm0 18a8 8 0 0 1-4.08-1.12l-.29-.17-2.85.77.76-2.78-.19-.3A8.05 8.05 0 1 1 12.04 20Zm4.42-6.02c-.24-.12-1.42-.7-1.64-.78-.22-.08-.38-.12-.54.12-.16.24-.62.78-.76.94-.14.16-.28.18-.52.06-.24-.12-1.01-.37-1.92-1.18-.71-.63-1.19-1.41-1.33-1.65-.14-.24-.01-.37.1-.49.1-.1.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.54-1.3-.74-1.78-.2-.47-.4-.4-.54-.41h-.46c-.16 0-.42.06-.64.3-.22.24-.84.82-.84 2s.86 2.32.98 2.48c.12.16 1.7 2.6 4.12 3.64.58.25 1.03.4 1.38.51.58.18 1.1.15 1.51.09.46-.07 1.42-.58 1.62-1.14.2-.56.2-1.04.14-1.14-.06-.1-.22-.16-.46-.28Z" />
                </svg>
                <span>
                  Share Payment Details
                  <span className="block text-[10px] font-normal">on WhatsApp</span>
                </span>
              </a>
            </div>

            <footer className="payment-confirmation-footer grid gap-4 border-t border-[#eee3da] bg-[#fffdfa] px-5 py-4 text-center sm:grid-cols-3 sm:px-8">
              <div className="flex items-center justify-center gap-3 text-left">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-7 w-7 shrink-0 text-[#a51f4a]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" />
                  <path d="m9 12 2 2 4-4" />
                </svg>
                <p className="text-xs font-semibold text-gray-800">
                  Secure UPI payment
                  <span className="mt-0.5 block font-normal text-gray-600">Your payment is being verified.</span>
                </p>
              </div>
              <div className="flex items-center justify-center gap-3 border-y border-[#eee3da] py-3 text-left sm:border-y-0 sm:border-x sm:px-3 sm:py-0">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-7 w-7 shrink-0 text-[#a51f4a]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 13v-2a8 8 0 0 1 16 0v2M4 13H2v4h4v-5H4Zm16 0h2v4h-4v-5h2ZM18 18c-1 2-3 3-6 3" />
                </svg>
                <p className="text-xs font-semibold text-gray-800">
                  Need help?
                  <span className="mt-0.5 block font-normal text-gray-600">Share your payment details on WhatsApp.</span>
                </p>
              </div>
              <div className="flex items-center justify-center gap-3 text-left">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-7 w-7 shrink-0 text-[#a51f4a]" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
                <p className="text-xs font-semibold text-gray-800">
                  Verification in progress
                  <span className="mt-0.5 block font-normal text-gray-600">We’ll update your order once verified.</span>
                </p>
              </div>
            </footer>
          </section>
        ) : singlePurchase && !buyNowReady ? (
          <p className="mt-8 text-sm text-gray-600" role="status">
            Loading your selected item…
          </p>
        ) : checkoutItems.length === 0 ? (
          <section className="mt-8 border border-[#eee3da] bg-white px-5 py-12 text-center sm:py-16">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="mx-auto h-10 w-10 text-[#8b4654]"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 8h14l1 12H4L5 8Z" />
              <path d="M9 9V6a3 3 0 0 1 6 0v3" />
            </svg>
            <h2 className="mt-4 font-serif text-2xl">
              {singlePurchase ? "No item selected" : "Your bag is empty"}
            </h2>
            <p className="mt-2 text-sm text-gray-600">
              {singlePurchase
                ? "Choose an in-stock product and select Buy Now to continue."
                : "Find a style you love and add it to your bag."}
            </p>
            <Link
              href="/#shop"
              className="mt-6 inline-flex bg-[#6e263c] px-6 py-3 text-xs font-semibold tracking-widest text-white transition-colors hover:bg-[#531b2d]"
            >
              EXPLORE SUITS
            </Link>
          </section>
        ) : (
          <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_20rem]">
            <section aria-label="Cart items" className="space-y-4">
              {checkoutItems.map((item) => (
                <article
                  key={item.product.name}
                  className="flex gap-4 border border-[#eee3da] bg-white p-3 sm:gap-5 sm:p-4"
                >
                  <CartProductImage item={item} />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <p className="text-xs font-medium tracking-wide text-[#8b4654]">
                      {item.product.category}
                    </p>
                    <h2 className="mt-1 font-medium leading-snug sm:text-lg">
                      {item.product.name}
                    </h2>
                    <p className="mt-2 font-semibold">
                      {currency.format(item.product.price)}
                    </p>

                    <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
                      <div
                        className="inline-flex items-center border border-[#e5d8cf]"
                        aria-label={`Quantity: ${item.quantity}`}
                      >
                        {!singlePurchase && (
                          <button
                            type="button"
                            onClick={() => decreaseQuantity(item.product.name)}
                            disabled={item.quantity <= 1}
                            aria-label={`Decrease ${item.product.name} quantity`}
                            className="h-9 w-9 text-lg text-[#6e263c] hover:bg-[#f4e9df] disabled:cursor-not-allowed disabled:text-gray-300"
                          >
                            −
                          </button>
                        )}
                        <span
                          className="min-w-9 text-center text-sm"
                          aria-live="polite"
                        >
                          {item.quantity}
                        </span>
                        {!singlePurchase && (
                          <button
                            type="button"
                            onClick={() => increaseQuantity(item.product.name)}
                            disabled={item.quantity === Number.MAX_SAFE_INTEGER}
                            aria-label={`Increase ${item.product.name} quantity`}
                            className="h-9 w-9 text-lg text-[#6e263c] hover:bg-[#f4e9df] disabled:cursor-not-allowed disabled:text-gray-300"
                          >
                            +
                          </button>
                        )}
                      </div>
                      <p className="text-sm font-semibold">
                        {currency.format(item.product.price * item.quantity)}
                      </p>
                    </div>

                    {!singlePurchase && (
                      <button
                        type="button"
                        onClick={() => removeItem(item.product.name)}
                        className="mt-3 w-fit text-xs text-gray-500 underline underline-offset-4 hover:text-[#6e263c]"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </section>

            <aside className="h-fit border border-[#eee3da] bg-white p-5 sm:p-6">
              <h2 className="font-serif text-2xl text-[#6e263c]">
                Order summary
              </h2>
              <div className="mt-5 flex justify-between gap-4 text-sm">
                <span>Subtotal</span>
                <span>{currency.format(subtotal)}</span>
              </div>
              <div className="mt-4 flex justify-between gap-4 border-t border-[#eee3da] pt-4 font-semibold">
                <span>Total</span>
                <span>{currency.format(subtotal)}</span>
              </div>
              <p className="mt-3 text-xs leading-5 text-gray-500">
                No hidden charges are applied.
              </p>
              {!checkoutShown && (
                <button
                  type="button"
                  onClick={handleProceedToCheckout}
                  className="mt-6 w-full bg-[#6e263c] px-5 py-3 text-xs font-semibold tracking-widest text-white transition-colors hover:bg-[#531b2d]"
                >
                  PROCEED TO CHECKOUT
                </button>
              )}
            </aside>
          </div>
        )}
        {checkoutItems.length > 0 &&
          checkoutShown &&
          paymentStage === "cart" && (
          <section
            id="delivery-address"
            className="mt-8 border border-[#eee3da] bg-white p-5 sm:p-7"
          >
            <h2 className="font-serif text-2xl text-[#6e263c]">
              Delivery address
            </h2>
            {addressSaved && !addressExpanded ? (
              <div className="mt-5">
                <div className="border border-[#eee3da] bg-[#fffdf9] p-4 text-sm leading-6">
                  <p className="font-semibold">
                    {deliveryAddress.firstName} {deliveryAddress.lastName}
                  </p>
                  <p>+91 {deliveryAddress.mobile}</p>
                  <p>
                    {deliveryAddress.locality}, {deliveryAddress.town},{" "}
                    {deliveryAddress.district}, {deliveryAddress.state}{" "}
                    {deliveryAddress.pincode}
                  </p>
                </div>
                <div className="mt-5 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setAddressExpanded(true)}
                    aria-expanded={addressExpanded}
                    className="border border-[#6e263c] px-5 py-3 text-xs font-semibold tracking-widest text-[#6e263c] transition-colors hover:bg-[#f4e9df]"
                  >
                    EDIT / EXPAND ADDRESS
                  </button>
                  <button
                    type="button"
                    onClick={handlePayNow}
                    className="bg-[#6e263c] px-6 py-3 text-xs font-semibold tracking-widest text-white transition-colors hover:bg-[#531b2d]"
                  >
                    PAY NOW · {currency.format(subtotal)}
                  </button>
                </div>
              </div>
            ) : (
            <>
              <p className="mt-2 text-sm leading-6 text-gray-600">
                Enter your details so we know where to deliver your order.
              </p>
              <form className="mt-6 space-y-5" onSubmit={handleAddressSubmit}>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-medium">
                  First name <span className="text-red-600" aria-hidden="true">*</span>
                  <input
                    required
                    autoComplete="given-name"
                    value={deliveryAddress.firstName}
                    title="Use letters only, up to 25 characters."
                    onChange={(event) =>
                      updateAddress(
                        "firstName",
                        event.target.value.replace(/[^\p{L}]/gu, "").slice(0, 25),
                      )
                    }
                    className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 outline-none focus:border-[#6e263c]"
                  />
                </label>
                <label className="block text-sm font-medium">
                  Last name <span className="text-red-600" aria-hidden="true">*</span>
                  <input
                    required
                    autoComplete="family-name"
                    value={deliveryAddress.lastName}
                    title="Use letters only, up to 25 characters."
                    onChange={(event) =>
                      updateAddress(
                        "lastName",
                        event.target.value.replace(/[^\p{L}]/gu, "").slice(0, 25),
                      )
                    }
                    className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 outline-none focus:border-[#6e263c]"
                  />
                </label>
                <label className="block text-sm font-medium sm:col-span-2">
                  Mobile number{" "}
                  <span className="text-red-600" aria-hidden="true">*</span>
                  <span className="mt-1 flex border border-[#e5d8cf] focus-within:border-[#6e263c]">
                    <span className="flex items-center border-r border-[#e5d8cf] bg-[#f9f4ef] px-3 text-sm text-gray-600">
                      +91
                    </span>
                    <input
                      required
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel-national"
                      value={deliveryAddress.mobile}
                      pattern="[0-9]{10}"
                      title="Enter a 10-digit mobile number."
                      onChange={(event) =>
                        updateAddress(
                          "mobile",
                          event.target.value.replace(/\D/g, "").slice(0, 10),
                        )
                      }
                      className="min-w-0 flex-1 px-3 py-2.5 outline-none"
                    />
                  </span>
                </label>
                <label className="block text-sm font-medium">
                  PIN code <span className="text-red-600" aria-hidden="true">*</span>
                  <span className="relative mt-1 block">
                    <input
                      required
                      inputMode="numeric"
                      autoComplete="postal-code"
                      value={deliveryAddress.pincode}
                      pattern="[0-9]{6,8}"
                      title="Enter 6 to 8 digits. Area lookup is available for standard 6-digit Indian PIN codes."
                      onChange={(event) =>
                        updateAddress(
                          "pincode",
                          event.target.value.replace(/\D/g, "").slice(0, 8),
                        )
                      }
                      className="w-full border border-[#e5d8cf] px-3 py-2.5 pr-10 outline-none focus:border-[#6e263c]"
                    />
                    {postalLookupLoading && (
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 24 24"
                        className="absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 animate-spin text-[#6e263c]"
                        fill="none"
                      >
                        <circle
                          cx="12"
                          cy="12"
                          r="9"
                          stroke="currentColor"
                          strokeOpacity=".25"
                          strokeWidth="3"
                        />
                        <path
                          d="M21 12a9 9 0 0 0-9-9"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                        />
                      </svg>
                    )}
                  </span>
                  <span className="mt-1 block text-xs font-normal text-gray-500">
                    Enter a 6-digit Indian PIN to find your area automatically.
                  </span>
                </label>
                <label className="block text-sm font-medium">
                  State <span className="text-red-600" aria-hidden="true">*</span>
                  <select
                    required
                    autoComplete="address-level1"
                    value={deliveryAddress.state}
                    onChange={(event) => updateAddress("state", event.target.value)}
                    className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 outline-none focus:border-[#6e263c]"
                  >
                    <option value="">Select state or union territory</option>
                    {indianStates.map((state) => (
                      <option key={state} value={state}>
                        {state}
                      </option>
                    ))}
                  </select>
                </label>
                {postOffices.length > 0 && (
                  <label className="block text-sm font-medium sm:col-span-2">
                    Area found for this PIN{" "}
                    <span className="text-red-600" aria-hidden="true">*</span>
                    <select
                      required
                      value={selectedPostOffice}
                      onChange={(event) =>
                        handlePostOfficeChange(event.target.value)
                      }
                      className="mt-1 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 outline-none focus:border-[#6e263c]"
                    >
                      {postOffices.map((office, index) => (
                        <option key={`${office.Name}-${index}`} value={index}>
                          {office.Name} — {office.District}, {office.State}
                        </option>
                      ))}
                    </select>
                    {postalLookupMessage && (
                      <span
                        className="mt-1 block text-xs font-normal text-gray-600"
                        role="status"
                        aria-live="polite"
                      >
                        {postalLookupMessage}
                      </span>
                    )}
                  </label>
                )}
                <label className="block text-sm font-medium">
                  District{" "}
                  <span className="text-red-600" aria-hidden="true">*</span>
                  <input
                    required
                    autoComplete="address-level2"
                    value={deliveryAddress.district}
                    onChange={(event) =>
                      updateAddress("district", event.target.value)
                    }
                    className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 outline-none focus:border-[#6e263c]"
                  />
                </label>
                <label className="block text-sm font-medium">
                  Town / city{" "}
                  <span className="text-red-600" aria-hidden="true">*</span>
                  <input
                    required
                    autoComplete="address-level2"
                    value={deliveryAddress.town}
                    onChange={(event) => updateAddress("town", event.target.value)}
                    className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 outline-none focus:border-[#6e263c]"
                  />
                </label>
                <label className="block text-sm font-medium sm:col-span-2">
                  Nearby locality / area{" "}
                  <span className="text-red-600" aria-hidden="true">*</span>
                  <input
                    required
                    autoComplete="address-line1"
                    value={deliveryAddress.locality}
                    onChange={(event) =>
                      updateAddress("locality", event.target.value)
                    }
                    className="mt-1 w-full border border-[#e5d8cf] px-3 py-2.5 outline-none focus:border-[#6e263c]"
                  />
                </label>
              </div>

              {postalLookupLoading && (
                <p className="text-sm text-gray-600" role="status">
                  Looking up area for this PIN code…
                </p>
              )}
              {postalLookupMessage && postOffices.length === 0 && (
                <p
                  className="text-sm text-gray-600"
                  role="status"
                  aria-live="polite"
                >
                  {postalLookupMessage}
                </p>
              )}

              <button
                type="submit"
                className="bg-[#6e263c] px-6 py-3 text-xs font-semibold tracking-widest text-white transition-colors hover:bg-[#531b2d]"
              >
                SAVE DELIVERY ADDRESS
              </button>
              </form>
            </>
            )}
          </section>
          )}
      </div>
    </main>
  );
}
