"use client";

import Image from "next/image";
import Link from "next/link";
import QRCode from "qrcode";
import { useEffect, useState, type FormEvent } from "react";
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
  const {
    items,
    storageError,
    increaseQuantity,
    decreaseQuantity,
    removeItem,
  } = useCart();
  const [checkoutOpen, setCheckoutOpen] = useState(false);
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
  const [paymentStage, setPaymentStage] = useState<
    "cart" | "payment" | "submitted"
  >("cart");
  const [orderReference, setOrderReference] = useState("");
  const [paymentQr, setPaymentQr] = useState<string | null>(null);
  const [paymentQrError, setPaymentQrError] = useState<string | null>(null);
  const subtotal = items.reduce(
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

  return (
    <main className="min-h-screen bg-[#fffdf9] px-4 py-8 text-[#30251f] sm:px-6 sm:py-12">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/"
          className="text-sm font-medium text-[#6e263c] underline underline-offset-4"
        >
          ← Continue shopping
        </Link>

        <h1 className="mt-6 font-serif text-3xl text-[#6e263c] sm:text-4xl">
          Your shopping bag
        </h1>

        {storageError && (
          <p
            role="alert"
            className="mt-5 border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
          >
            {storageError}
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
                I HAVE PAID
              </button>
            </div>
          </section>
        ) : paymentStage === "submitted" ? (
          <section className="mt-8 border border-[#eee3da] bg-white px-5 py-12 text-center sm:py-16">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-2xl text-amber-800">
              …
            </div>
            <h2 className="mt-5 font-serif text-2xl text-[#6e263c] sm:text-3xl">
              Payment awaiting verification
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-gray-600">
              You told us you completed the UPI payment. This website cannot
              verify the transfer, so your order is not confirmed until the
              payment is checked.
            </p>
            <p className="mt-5 text-sm text-gray-600">
              Order reference:{" "}
              <span className="font-semibold text-[#30251f]">
                {orderReference}
              </span>
            </p>
            <p className="mt-2 font-semibold">{currency.format(subtotal)}</p>
            <Link
              href="/"
              className="mt-7 inline-flex bg-[#6e263c] px-6 py-3 text-xs font-semibold tracking-widest text-white transition-colors hover:bg-[#531b2d]"
            >
              FINISH
            </Link>
          </section>
        ) : items.length === 0 ? (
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
            <h2 className="mt-4 font-serif text-2xl">Your bag is empty</h2>
            <p className="mt-2 text-sm text-gray-600">
              Find a style you love and add it to your bag.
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
              {items.map((item) => (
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
                        <button
                          type="button"
                          onClick={() => decreaseQuantity(item.product.name)}
                          disabled={item.quantity <= 1}
                          aria-label={`Decrease ${item.product.name} quantity`}
                          className="h-9 w-9 text-lg text-[#6e263c] hover:bg-[#f4e9df] disabled:cursor-not-allowed disabled:text-gray-300"
                        >
                          −
                        </button>
                        <span
                          className="min-w-9 text-center text-sm"
                          aria-live="polite"
                        >
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => increaseQuantity(item.product.name)}
                          disabled={item.quantity === Number.MAX_SAFE_INTEGER}
                          aria-label={`Increase ${item.product.name} quantity`}
                          className="h-9 w-9 text-lg text-[#6e263c] hover:bg-[#f4e9df] disabled:cursor-not-allowed disabled:text-gray-300"
                        >
                          +
                        </button>
                      </div>
                      <p className="text-sm font-semibold">
                        {currency.format(item.product.price * item.quantity)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeItem(item.product.name)}
                      className="mt-3 w-fit text-xs text-gray-500 underline underline-offset-4 hover:text-[#6e263c]"
                    >
                      Remove
                    </button>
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
              {!checkoutOpen && (
                <button
                  type="button"
                  onClick={() => {
                    setCheckoutOpen(true);
                    window.setTimeout(() => {
                      document
                        .getElementById("delivery-address")
                        ?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }, 0);
                  }}
                  className="mt-6 w-full bg-[#6e263c] px-5 py-3 text-xs font-semibold tracking-widest text-white transition-colors hover:bg-[#531b2d]"
                >
                  PROCEED TO CHECKOUT
                </button>
              )}
            </aside>
          </div>
        )}
        {items.length > 0 &&
          checkoutOpen &&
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
