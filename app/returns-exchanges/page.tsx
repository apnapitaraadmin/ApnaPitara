import type { Metadata } from "next";
import Link from "next/link";

type PolicySection = {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  steps?: string[];
  note?: string;
  link?: { href: string; label: string };
};

export const metadata: Metadata = {
  title: "Returns & Exchanges Policy | Mann Ki Pasand",
  description:
    "Read the Mann Ki Pasand returns, exchanges, refunds and cancellation policy.",
};

const policySections: PolicySection[] = [
  {
    title: "1. Return Eligibility",
    paragraphs: [
      "A product may be eligible for return under the following circumstances:",
    ],
    bullets: [
      "You received a damaged product.",
      "You received a defective product.",
      "You received a different product from the one you ordered.",
      "You received an incomplete order or missing items.",
      "The product does not match its listed description in a material way.",
    ],
    note:
      "Returns are subject to product category, seller verification and the applicable conditions mentioned in this policy.",
  },
  {
    title: "2. Parcel-Opening Video Is Required",
    paragraphs: [
      "To raise a claim for a damaged, defective, incorrect or incomplete item, you must provide a complete 360° parcel-opening video. Please follow these instructions while recording:",
    ],
    bullets: [
      "Start recording before opening the parcel, ensuring the sealed package and shipping label are clearly visible.",
      "Show the parcel from all sides (360°) before opening it.",
      "Open the parcel and show the contents in the same video.",
      "Clearly show the received item and the damage, defect, incorrect product or missing item.",
      "Record the video in one continuous take. It must not be cut, paused, edited or combined with other clips.",
    ],
    note:
      "Important: Claims submitted without a complete parcel-opening video may not be accepted, as the video is required to help verify the condition of the parcel and its contents at delivery.",
  },
  {
    title: "3. Return Request Time Limit",
    paragraphs: [
      "Customers should raise a return or exchange request within 7 days of receiving the product. To help resolve your request quickly, please provide:",
    ],
    bullets: [
      "Your order number.",
      "Clear photographs or videos of the product.",
      "Photographs of the original packaging, where relevant.",
      "A brief explanation of the issue.",
    ],
    note:
      "Requests received after the applicable return window may not be accepted unless required by applicable law.",
  },
  {
    title: "4. Exchange Policy",
    paragraphs: [
      "Exchanges may be available for eligible products, subject to:",
    ],
    bullets: [
      "Product availability.",
      "Availability of the required size, colour or variant.",
      "Approval of the exchange request.",
      "The applicable seller's exchange conditions.",
    ],
    note:
      "If the requested replacement is unavailable, our team will assist you with the available resolution, including a refund where applicable.",
  },
  {
    title: "5. How to Request a Return or Exchange",
    paragraphs: ["Follow these steps:"],
    steps: [
      "Visit the My Orders or Track Order section.",
      "Select the order containing the product.",
      "Email apnapitara.admin@gmail.com or call +91 8168141869 to contact us.",
      "Share your order number and the reason for your request.",
      "Upload clear photographs or videos showing the issue.",
      "Our team will review your request and communicate the next steps.",
    ],
    note:
      "This website does not currently have a My Orders section or a dedicated return-request form. The Contact Us message form is preview-only and does not send enquiries; email apnapitara.admin@gmail.com or call +91 8168141869 to submit a request. Please do not send a product back before receiving return instructions.",
    link: { href: "/track-order", label: "Go to Track Order" },
  },
  {
    title: "6. Return Verification and Pickup",
    paragraphs: ["Once we receive your request:"],
    bullets: [
      "Our team will review the submitted details.",
      "We may contact the concerned seller to verify the issue.",
      "If approved, we will share the return instructions.",
      "Return pickup or shipping arrangements will be communicated to you.",
    ],
    note:
      "Return pickup availability may depend on your location and the seller's logistics arrangements.",
  },
  {
    title: "7. Refund Policy",
    paragraphs: [
      "Refunds may be applicable for approved return requests, cancellations or other eligible situations. Once your refund is approved:",
    ],
    bullets: [
      "The refund will be processed through the applicable payment method or an agreed payment channel.",
      "The processing timeline will be communicated to you.",
      "You may be asked to provide transaction or payment details if required.",
    ],
    note:
      "Refund timelines may vary depending on the payment provider and banking process.",
  },
  {
    title: "8. Order Cancellation",
    paragraphs: [
      "If you wish to cancel an order, please contact us as soon as possible. Cancellation requests may be accepted before the order is processed or dispatched, subject to the applicable conditions.",
      "Orders that have already been dispatched may not be eligible for cancellation and may need to follow the return process.",
      "For approved cancellations after payment, eligible refunds will be processed according to our Refund Policy.",
    ],
  },
  {
    title: "9. Damaged, Defective or Incorrect Products",
    paragraphs: [
      "If you receive a damaged, defective or incorrect product:",
    ],
    bullets: [
      "Inform us within 48 hours of delivery, preferably.",
      "Share clear photographs or an unboxing video, if available.",
      "Keep the original packaging and product tags until the issue is resolved.",
    ],
    note:
      "Our team will investigate the issue and coordinate with the seller to provide an appropriate resolution. The absence of an unboxing video alone will not automatically invalidate a genuine complaint.",
  },
  {
    title: "10. Return Shipping Charges",
    paragraphs: [
      "Return shipping charges, where applicable, will depend on the reason for the return and the outcome of the review.",
      "For verified cases involving damaged, defective or incorrect products, Mann Ki Pasand will coordinate an appropriate resolution in accordance with applicable law.",
      "For other eligible returns, any applicable charges will be communicated before the return is arranged.",
    ],
  },
  {
    title: "11. Important Notes",
    bullets: [
      "Products should be returned in their original condition with tags, packaging and accessories, where applicable.",
      "Please ensure that the correct product is packed before handing it over for return.",
      "Refunds and exchanges are subject to verification and applicable eligibility conditions.",
      "Mann Ki Pasand coordinates with associated sellers to resolve customer concerns.",
      "Nothing in this policy limits your statutory rights as a consumer.",
    ],
  },
  {
    title: "12. Need Help?",
    paragraphs: [
      "If you have questions about returns, exchanges or refunds, email apnapitara.admin@gmail.com or call +91 8168141869. Please include your order number.",
    ],
    link: { href: "/contact-us", label: "Contact us" },
  },
];

export default function ReturnsExchangesPage() {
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
            Returns &amp; Exchanges Policy
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-gray-600">
            At Mann Ki Pasand, your satisfaction matters to us. We want you to
            enjoy every purchase and have a smooth shopping experience. If you
            receive a damaged, defective, incorrect or eligible product,
            we&apos;re here to help. Please read this policy carefully before
            placing your order.
          </p>
        </header>

        <div className="mt-7 space-y-5">
          {policySections.map((section) => (
            <section
              key={section.title}
              className="border border-[#eee3da] bg-white p-5 sm:p-7"
            >
              <h2 className="font-serif text-xl text-[#6e263c]">
                {section.title}
              </h2>
              {section.paragraphs?.map((paragraph) => (
                <p
                  key={paragraph}
                  className="mt-3 text-sm leading-7 text-gray-600"
                >
                  {paragraph}
                </p>
              ))}
              {section.bullets && section.bullets.length > 0 && (
                <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-gray-600 marker:text-[#e58a98]">
                  {section.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              )}
              {section.steps && section.steps.length > 0 && (
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-gray-600 marker:font-semibold marker:text-[#8b4654]">
                  {section.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              )}
              {section.note && (
                <p className="mt-4 border-l-2 border-[#e58a98] bg-[#fff8f0] px-4 py-3 text-sm leading-6 text-[#5b4144]">
                  {section.note}
                </p>
              )}
              {section.link && (
                <Link
                  href={section.link.href}
                  className="mt-4 inline-flex min-h-10 items-center font-semibold text-[#6e263c] underline underline-offset-4 hover:text-[#8b4654]"
                >
                  {section.link.label}
                </Link>
              )}
            </section>
          ))}
        </div>

        <footer className="mt-7 border border-[#eadbd3] bg-[#f7eadf] p-6 text-center">
          <p className="font-serif text-lg text-[#4a1727]">Mann Ki Pasand</p>
          <p className="font-serif italic text-[#8b4654]">
            Mera Mann, Meri Pasand.
          </p>
          <p className="mt-1 text-sm text-gray-600">
            Your ethnic style destination.
          </p>
        </footer>
      </div>
    </main>
  );
}
