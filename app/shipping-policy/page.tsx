import Link from "next/link";

type PolicySection = {
  title: string;
  paragraphs?: string[];
  bullets?: string[];
  link?: { href: string; label: string };
};

const policySections: PolicySection[] = [
  {
    title: "1. Order Processing",
    bullets: [
      "Orders are processed after successful payment verification.",
      "Once your payment is confirmed, your order is shared with the concerned seller for processing.",
      "Processing time may vary depending on product availability, seller location and order requirements.",
      "You will receive an order confirmation and updates through the communication channels available on our platform.",
    ],
  },
  {
    title: "2. Shipping and Delivery",
    bullets: [
      "Products are shipped by our associated sellers or their delivery partners.",
      "Delivery availability depends on your delivery PIN code and the seller's serviceable locations.",
      "Estimated delivery timelines, wherever available, will be communicated during checkout or through order updates.",
      "Delivery timelines may vary depending on your location, seller availability and courier operations.",
    ],
  },
  {
    title: "3. Shipping Charges",
    bullets: [
      "Applicable shipping charges, if any, will be displayed during checkout before you complete your order.",
      "Shipping charges may vary depending on the product, delivery location, package size and seller.",
      "Please review the final order amount before making payment.",
    ],
  },
  {
    title: "4. Order Tracking",
    paragraphs: [
      "You can track your order through the Track Order section on our website. Depending on the availability of tracking information, you may be able to view updates such as:",
    ],
    bullets: [
      "Order Placed",
      "Payment Verification Pending",
      "Order Confirmed",
      "Processing",
      "Shipped",
      "Out for Delivery",
      "Delivered",
      "Courier tracking details will be provided wherever available.",
    ],
    link: { href: "/track-order", label: "Track an order" },
  },
  {
    title: "5. Delivery Delays",
    paragraphs: [
      "Although we make every effort to ensure timely delivery, delays may occasionally occur due to:",
      "We appreciate your patience in such situations. Use the Track Order page to check available updates. For assistance, email apnapitara.admin@gmail.com or call +91 8168141869. The website message form is preview-only and does not send enquiries.",
    ],
    bullets: [
      "Weather conditions or natural events.",
      "Courier or logistics issues.",
      "Regional restrictions or transportation disruptions.",
      "Seller processing delays.",
      "Incorrect or incomplete delivery information.",
    ],
    link: { href: "/contact-us", label: "Contact us" },
  },
  {
    title: "6. Incorrect Address or Contact Details",
    paragraphs: [
      "Please ensure that your delivery address, PIN code and mobile number are correct when placing your order.",
      "If you need to update your delivery details, email apnapitara.admin@gmail.com or call +91 8168141869 as soon as possible. Changes may not be possible once your order has been processed or dispatched.",
      "Mann Ki Pasand will not be responsible for delivery issues arising from incorrect or incomplete information provided by the customer, subject to applicable consumer rights.",
    ],
  },
  {
    title: "7. Failed Delivery",
    paragraphs: [
      "If a delivery attempt is unsuccessful due to an incorrect address, unavailable recipient or other delivery-related issue, the courier or seller may attempt redelivery where possible.",
      "Please ensure someone is available to receive the package at the provided delivery address.",
      "For assistance with a failed delivery, email apnapitara.admin@gmail.com or call +91 8168141869 with your order number.",
    ],
  },
  {
    title: "8. Damaged or Missing Packages",
    paragraphs: [
      "If you receive a package that appears damaged, tampered with or incomplete, please email apnapitara.admin@gmail.com or call +91 8168141869 as soon as possible. Share the following details:",
      "Our team will review your concern and assist you according to our Returns & Exchanges Policy.",
    ],
    bullets: [
      "Your order number.",
      "Photographs or videos of the package and product, where available.",
      "A brief description of the issue.",
    ],
    link: {
      href: "/returns-exchanges",
      label: "View Returns & Exchanges Policy",
    },
  },
  {
    title: "9. Multiple Products and Sellers",
    bullets: [
      "If your order contains products from different sellers, the products may be processed or dispatched separately.",
      "Where applicable, separate shipment and tracking information may be provided.",
    ],
  },
  {
    title: "10. Contact Us",
    paragraphs: [
      "For questions regarding shipping or delivery delays, email apnapitara.admin@gmail.com or call +91 8168141869. Please mention your order number. For order updates, use the Track Order page.",
      "The Contact Us message form is a preview only and does not send enquiries.",
    ],
    link: { href: "/track-order", label: "Go to Track Order" },
  },
];

export default function ShippingPolicyPage() {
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
            Shipping Policy
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-gray-600">
            At Mann Ki Pasand, we want your favourite products to reach you
            safely and conveniently. We work with our associated sellers and
            delivery partners to prepare, dispatch and deliver your orders.
            Please read this policy to understand how we handle shipping and
            delivery.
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
