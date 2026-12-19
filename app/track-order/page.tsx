"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

type Fulfilment = {
  status: string;
  courierName: string | null;
  trackingNumber: string | null;
  expectedDeliveryAt: string | null;
};

type TrackedOrder = {
  orderNumber: string;
  orderStatus: string;
  paymentStatus: string;
  createdAt: string;
  fulfilments: Fulfilment[];
};

type OrderStatusStep = {
  key: string;
  title: string;
  description: string;
};

const orderStatusSteps: OrderStatusStep[] = [
  {
    key: "order_placed",
    title: "Order Placed",
    description: "Your order has been successfully received.",
  },
  {
    key: "pending_payment",
    title: "Payment Verification Pending",
    description:
      "We're verifying your payment. Your order will be processed once the payment is confirmed.",
  },
  {
    key: "confirmed",
    title: "Order Confirmed",
    description: "Your payment has been verified and your order is confirmed.",
  },
  {
    key: "processing",
    title: "Processing",
    description: "Your order is being prepared by our seller.",
  },
  {
    key: "dispatched",
    title: "Shipped",
    description: "Your order has been dispatched and is on its way to you.",
  },
  {
    key: "out_for_delivery",
    title: "Out for Delivery",
    description: "Your order is on its way to your delivery address.",
  },
  {
    key: "delivered",
    title: "Delivered",
    description:
      "Your order has been successfully delivered. We hope you love your purchase!",
  },
];

const statusStepIndex: Record<string, number> = {
  pending_payment: 1,
  confirmed: 2,
  processing: 3,
  dispatched: 4,
  out_for_delivery: 5,
  delivered: 6,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseTrackedOrder(value: unknown): TrackedOrder | null {
  if (
    !isRecord(value) ||
    typeof value.orderNumber !== "string" ||
    typeof value.orderStatus !== "string" ||
    typeof value.paymentStatus !== "string" ||
    typeof value.createdAt !== "string" ||
    !Array.isArray(value.fulfilments)
  ) {
    return null;
  }

  const fulfilments: Fulfilment[] = [];
  for (const fulfilment of value.fulfilments) {
    if (
      !isRecord(fulfilment) ||
      typeof fulfilment.status !== "string" ||
      (fulfilment.courierName !== null &&
        typeof fulfilment.courierName !== "string") ||
      (fulfilment.trackingNumber !== null &&
        typeof fulfilment.trackingNumber !== "string") ||
      (fulfilment.expectedDeliveryAt !== null &&
        typeof fulfilment.expectedDeliveryAt !== "string")
    ) {
      return null;
    }

    fulfilments.push({
      status: fulfilment.status,
      courierName: fulfilment.courierName,
      trackingNumber: fulfilment.trackingNumber,
      expectedDeliveryAt: fulfilment.expectedDeliveryAt,
    });
  }

  return {
    orderNumber: value.orderNumber,
    orderStatus: value.orderStatus,
    paymentStatus: value.paymentStatus,
    createdAt: value.createdAt,
    fulfilments,
  };
}

function formatStatus(status: string) {
  return status.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });
}

export default function TrackOrderPage() {
  const [orderNumber, setOrderNumber] = useState("");
  const [mobile, setMobile] = useState("");
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [message, setMessage] = useState("");
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setNeedsSignIn(false);
    setOrder(null);
    setIsLoading(true);

    try {
      const response = await fetch("/api/customer/order-tracking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber, mobile }),
      });
      const payload: unknown = await response.json();

      if (response.status === 401 || response.status === 403) {
        setNeedsSignIn(true);
        setMessage(
          "Sign in with OTP using the registered mobile number for this order, then try again.",
        );
        return;
      }

      if (!response.ok) {
        setMessage(
          isRecord(payload) && typeof payload.message === "string"
            ? payload.message
            : "We couldn't find your order. Check your details and try again.",
        );
        return;
      }

      const trackedOrder =
        isRecord(payload) && isRecord(payload.data)
          ? parseTrackedOrder(payload.data)
          : null;
      if (!trackedOrder) {
        throw new Error("The order tracking response was invalid.");
      }
      setOrder(trackedOrder);
    } catch (error) {
      console.error("Could not retrieve the customer order status.", error);
      setMessage(
        error instanceof Error
          ? error.message
          : "Order tracking is temporarily unavailable. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  const currentStep = order
    ? statusStepIndex[order.orderStatus]
    : undefined;
  const exceptionalStatus =
    order &&
    ["cancelled", "return_requested", "returned"].includes(order.orderStatus);

  return (
    <main className="min-h-screen bg-[#fffdf9] px-4 py-8 text-[#30251f] sm:px-6 sm:py-12">
      <div className="mx-auto max-w-3xl">
        <Link
          href="/"
          className="text-sm font-medium text-[#6e263c] underline underline-offset-4"
        >
          &larr; Back to home
        </Link>

        <header className="mt-8 border border-[#eadbd3] bg-[#f7eadf] px-5 py-9 text-center sm:px-10 sm:py-12">
          <p className="text-xs font-semibold tracking-[0.2em] text-[#8b4654]">
            MANN KI PASAND
          </p>
          <h1 className="mt-3 font-serif text-3xl text-[#4a1727] sm:text-4xl">
            Track Your Order
          </h1>
          <p className="mt-3 font-serif text-xl text-[#6e263c]">
            Your favourite picks are on their way!
          </p>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-gray-600">
            Want to know where your order has reached? Enter your order details
            below to check the latest status of your Mann Ki Pasand order.
          </p>
        </header>

        <section className="mt-7 border border-[#eee3da] bg-white p-5 sm:p-8">
          <h2 className="font-serif text-2xl text-[#6e263c]">
            Find your order
          </h2>
          <p className="mt-2 text-sm leading-6 text-gray-600">
            For your security, sign in with OTP using the same registered mobile
            number before checking an order.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <label className="block text-sm font-medium">
              Order Number
              <input
                required
                autoComplete="off"
                maxLength={40}
                pattern="[A-Za-z0-9][A-Za-z0-9\-]{3,39}"
                value={orderNumber}
                onChange={(event) => {
                  setOrderNumber(
                    event.target.value
                      .replace(/[^A-Za-z0-9-]/g, "")
                      .slice(0, 40),
                  );
                  setOrder(null);
                  setMessage("");
                  setNeedsSignIn(false);
                }}
                placeholder="e.g. MKP-10001"
                title="Enter the order number shown in your order details."
                className="mt-1 w-full border border-[#e5d8cf] px-3 py-3 outline-none focus:border-[#6e263c]"
              />
            </label>

            <label className="block text-sm font-medium">
              Registered Mobile Number
              <span className="mt-1 flex border border-[#e5d8cf] focus-within:border-[#6e263c]">
                <span className="flex items-center border-r border-[#e5d8cf] bg-[#f9f4ef] px-3 text-gray-600">
                  +91
                </span>
                <input
                  required
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  pattern="[0-9]{10}"
                  maxLength={10}
                  value={mobile}
                  onChange={(event) => {
                    setMobile(event.target.value.replace(/\D/g, "").slice(0, 10));
                    setOrder(null);
                    setMessage("");
                    setNeedsSignIn(false);
                  }}
                  placeholder="10-digit mobile number"
                  title="Enter the 10-digit mobile number used while placing your order."
                  className="min-w-0 flex-1 px-3 py-3 outline-none"
                />
              </span>
            </label>

            {message && (
              <div
                role={needsSignIn ? "status" : "alert"}
                className="border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900"
              >
                <p>{message}</p>
                {needsSignIn && (
                  <Link
                    href="/account/login?next=%2Ftrack-order"
                    className="mt-2 inline-block font-semibold underline underline-offset-4"
                  >
                    Sign in with OTP
                  </Link>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="min-h-12 w-full bg-[#6e263c] px-5 py-3 text-sm font-semibold tracking-wide text-white transition-colors hover:bg-[#531b2d] disabled:cursor-wait disabled:bg-gray-400 sm:w-auto sm:min-w-48"
            >
              {isLoading ? "CHECKING ORDER…" : "TRACK MY ORDER"}
            </button>
          </form>
        </section>

        {order && (
          <section
            aria-live="polite"
            className="mt-7 border border-[#eee3da] bg-white p-5 sm:p-8"
          >
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#eee3da] pb-5">
              <div>
                <p className="text-xs font-medium tracking-wide text-[#8b4654]">
                  ORDER NUMBER
                </p>
                <h2 className="mt-1 font-serif text-2xl text-[#6e263c]">
                  {order.orderNumber}
                </h2>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-xs font-medium tracking-wide text-[#8b4654]">
                  CURRENT STATUS
                </p>
                <p className="mt-1 font-semibold text-[#4a1727]">
                  {formatStatus(order.orderStatus)}
                </p>
              </div>
            </div>
            <p className="mt-4 text-sm text-gray-600">
              Order placed {formatDate(order.createdAt)}
              <span className="mx-2 text-[#d7aeb1]">·</span>
              Payment: {formatStatus(order.paymentStatus)}
            </p>

            {exceptionalStatus ? (
              <p className="mt-5 border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
                Latest order status: {formatStatus(order.orderStatus)}.
              </p>
            ) : (
              <ol className="mt-6 space-y-5">
                {orderStatusSteps.map((step, index) => {
                  const isComplete =
                    currentStep !== undefined && index < currentStep;
                  const isCurrent = currentStep === index;

                  return (
                    <li key={step.key} className="flex gap-4">
                      <span
                        aria-hidden="true"
                        className={`mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                          isComplete || isCurrent
                            ? "border-[#6e263c] bg-[#6e263c] text-white"
                            : "border-[#d7aeb1] text-[#8b4654]"
                        }`}
                      >
                        {isComplete ? "✓" : index + 1}
                      </span>
                      <div>
                        <h3
                          className={`font-semibold ${
                            isCurrent ? "text-[#6e263c]" : "text-[#39272b]"
                          }`}
                        >
                          {step.title}
                          {isCurrent && (
                            <span className="ml-2 text-xs font-medium text-[#8b4654]">
                              Current
                            </span>
                          )}
                        </h3>
                        <p className="mt-1 text-sm leading-6 text-gray-600">
                          {step.description}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}

            {order.fulfilments.some(
              (fulfilment) =>
                fulfilment.courierName ||
                fulfilment.trackingNumber ||
                fulfilment.expectedDeliveryAt,
            ) && (
              <div className="mt-6 border-t border-[#eee3da] pt-5">
                <h3 className="font-serif text-xl text-[#6e263c]">
                  Delivery details
                </h3>
                <ul className="mt-3 space-y-3">
                  {order.fulfilments.map((fulfilment, index) => (
                    <li
                      key={`${fulfilment.trackingNumber ?? fulfilment.status}-${index}`}
                      className="border border-[#eee3da] bg-[#fffdf9] p-4 text-sm leading-6"
                    >
                      <p className="font-medium">
                        {fulfilment.courierName ?? "Delivery partner"}
                      </p>
                      {fulfilment.trackingNumber && (
                        <p className="mt-1">
                          Tracking number: {fulfilment.trackingNumber}
                        </p>
                      )}
                      {fulfilment.expectedDeliveryAt && (
                        <p className="mt-1 text-gray-600">
                          Expected delivery:{" "}
                          {formatDate(fulfilment.expectedDeliveryAt)}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        <section className="mt-7 border border-[#eee3da] bg-white p-5 sm:p-8">
          <h2 className="font-serif text-2xl text-[#6e263c]">
            Understanding Your Order Status
          </h2>
          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            {orderStatusSteps.map((step) => (
              <div key={step.key} className="border-l-2 border-[#e58a98] pl-4">
                <dt className="font-semibold text-[#4a1727]">{step.title}</dt>
                <dd className="mt-1 text-sm leading-6 text-gray-600">
                  {step.description}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mt-7 border border-[#eee3da] bg-[#f7eadf] p-5 text-center sm:p-7">
          <h2 className="font-serif text-2xl text-[#6e263c]">
            Need Help With Your Order?
          </h2>
          <p className="mt-2 text-sm leading-6 text-gray-600">
            If you have questions or concerns, keep your order number handy.
            Email apnapitara.admin@gmail.com or call +91 8168141869. The Contact
            Us message form is a preview only and does not send enquiries.
          </p>
          <Link
            href="/contact-us"
            className="mt-3 inline-block font-semibold text-[#6e263c] underline underline-offset-4"
          >
            Contact us
          </Link>
          <p className="mt-5 font-serif text-lg text-[#4a1727]">
            Mann Ki Pasand
          </p>
          <p className="font-serif italic text-[#8b4654]">
            Mera Mann, Meri Pasand.
          </p>
        </section>
      </div>
    </main>
  );
}
