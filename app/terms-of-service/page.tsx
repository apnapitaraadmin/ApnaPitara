import type { Metadata } from "next";
import Link from "next/link";

type TermsContent = {
  title?: string;
  paragraphs?: string[];
  bullets?: string[];
  steps?: string[];
  note?: string;
  link?: { href: string; label: string };
};

type TermsSection = TermsContent & {
  title: string;
  subsections?: TermsContent[];
};

export const metadata: Metadata = {
  title: "Terms of Service | Mann Ki Pasand",
  description:
    "Read the terms that apply when browsing and using the Mann Ki Pasand website.",
};

const termsSections: TermsSection[] = [
  {
    title: "1. About Mann Ki Pasand",
    paragraphs: [
      "Mann Ki Pasand is an online marketplace offering women's ethnic wear, sarees, jewellery, home collection and other lifestyle products.",
      "We work with independent sellers and suppliers who list and fulfil products through our platform. Depending on the product and order arrangement:",
    ],
    bullets: [
      "Products may be sourced and supplied by independent sellers.",
      "Mann Ki Pasand provides the online shopping platform and coordinates order management and customer support.",
      "Sellers or their designated delivery partners may be responsible for packing and delivering orders.",
      "Mann Ki Pasand facilitates communication and assistance regarding orders, returns and other customer concerns.",
    ],
    note: "The seller and fulfilment arrangement for a product may vary.",
  },
  {
    title: "2. Eligibility to Use the Website",
    paragraphs: ["By using our website, you confirm that:"],
    bullets: [
      "You are at least 18 years old, or are accessing the website under the supervision and involvement of a parent or lawful guardian where permitted by law.",
      "The information you provide is accurate and complete.",
      "You will use the website only for lawful purposes.",
      "You will not misuse the website or attempt to disrupt its operation.",
    ],
  },
  {
    title: "3. Customer Account and Mobile Number Verification",
    paragraphs: [
      "Certain website features may require you to register or verify your mobile number through OTP. You are responsible for:",
    ],
    bullets: [
      "Providing a valid mobile number and accurate account details.",
      "Keeping your account information updated.",
      "Maintaining control over access to your mobile number.",
      "Not sharing OTPs or verification codes with anyone.",
    ],
    note:
      "You must notify us if you suspect unauthorised access to your account. We reserve the right to restrict or suspend accounts involved in fraudulent, abusive or unlawful activities, subject to applicable law.",
  },
  {
    title: "4. Product Information and Availability",
    paragraphs: [
      "We make reasonable efforts to display accurate product descriptions, images, prices, sizes, colours and other details. However:",
    ],
    bullets: [
      "Actual product colours may vary slightly due to lighting, photography or screen settings.",
      "Minor variations in design, fabric, pattern or appearance may occur.",
      "Product availability may change without prior notice.",
      "Product images are intended to represent the product but may not always show every detail.",
      "Sizes and measurements should be checked before placing an order.",
    ],
    note:
      "If a product becomes unavailable after an order is placed, we may contact you regarding cancellation and an applicable refund.",
  },
  {
    title: "5. Prices and Offers",
    paragraphs: [
      "All product prices and applicable charges will be displayed on the website before you place your order.",
    ],
    bullets: [
      "Prices are subject to change without prior notice.",
      "Applicable delivery or other charges will be displayed during checkout, where applicable.",
      "Offers and discounts may be subject to additional conditions.",
      "Promotional offers cannot be combined unless expressly stated.",
      "In case of a genuine pricing or listing error, we may contact you before processing the order.",
    ],
    note:
      "We will not knowingly charge you an amount different from the amount disclosed and accepted at checkout.",
  },
  {
    title: "6. Placing and Confirming Orders",
    paragraphs: [
      "When you place an order, you are submitting a request to purchase the selected products. An order is not necessarily confirmed merely because you have submitted the order details.",
      "Depending on the payment and order-verification process:",
    ],
    steps: [
      "You select the products and provide delivery details.",
      "You submit the order.",
      "You complete the displayed payment process.",
      "Mann Ki Pasand verifies the payment, where manual verification is applicable.",
      "The order is confirmed after the required verification and acceptance.",
    ],
    note:
      "We may contact you if additional information is needed to process your order. We reserve the right to decline or cancel an order for legitimate reasons, including product unavailability, suspected fraud, incorrect pricing or delivery limitations. Where payment has already been received, an applicable refund will be processed.",
  },
  {
    title: "7. Payments",
    paragraphs: [
      "We currently support the payment methods displayed on our website, which may include UPI payments. For manual UPI payments:",
    ],
    bullets: [
      "Customers must pay the correct order amount using the payment details displayed during checkout.",
      "Customers may be required to submit the UPI transaction reference number (UTR).",
      "Order confirmation may remain pending until payment verification is completed.",
      "Customers should retain their payment confirmation or transaction receipt.",
    ],
    subsections: [
      {
        title: "Important payment safety rules",
        bullets: [
          "Never share your UPI PIN, ATM PIN, banking password or bank OTP with anyone claiming to represent Mann Ki Pasand.",
          "We will never ask you to disclose confidential banking credentials to verify an order.",
          "Do not make additional payments unless the request is verified through our official communication channels.",
        ],
      },
    ],
  },
  {
    title: "8. Shipping and Delivery",
    paragraphs: [
      "Delivery arrangements may be handled by the relevant seller or an appointed delivery partner.",
    ],
    bullets: [
      "Delivery availability depends on the product, seller and delivery PIN code.",
      "Estimated delivery timelines, where provided, are indicative and may vary.",
      "Different products in the same order may be dispatched separately.",
      "Customers must provide an accurate and complete delivery address and contact number.",
      "Delays may occur due to weather, logistics disruptions, operational issues or circumstances beyond reasonable control.",
    ],
    note:
      "Mann Ki Pasand will provide reasonable assistance with delivery-related queries. Contact us at apnapitara.admin@gmail.com or +91 8168141869. The website message form is preview-only and does not send enquiries.",
    link: { href: "/shipping-policy", label: "Read the Shipping Policy" },
  },
  {
    title: "9. Order Cancellation",
    paragraphs: [
      "Customers may request cancellation before the order has been dispatched.",
    ],
    bullets: [
      "Cancellation requests are subject to the current processing and dispatch status.",
      "Once an order has been dispatched, cancellation may no longer be possible.",
      "If an order is successfully cancelled after payment, an applicable refund will be processed according to our Refund Policy and applicable law.",
      "Orders cancelled due to product unavailability or other reasons attributable to the seller or platform will be handled appropriately.",
    ],
    note:
      "Please contact us as soon as possible if you want to cancel an order. Email apnapitara.admin@gmail.com or call +91 8168141869. The website message form is preview-only and does not send enquiries.",
  },
  {
    title: "10. Returns, Exchanges and Refunds",
    paragraphs: [
      "Returns, exchanges and refunds are governed by our separate Returns & Exchanges Policy. Please review that policy before placing an order.",
      "In general:",
    ],
    bullets: [
      "Eligible products may be considered for return or exchange according to the applicable policy.",
      "Requests must be submitted within the stated reporting period.",
      "Products may need to be unused and returned with original packaging, tags and accessories, where applicable.",
      "Refunds are subject to verification and approval.",
      "Refund processing time may depend on the payment method and banking service provider.",
    ],
    link: {
      href: "/returns-exchanges",
      label: "Read the Returns & Exchanges Policy",
    },
    subsections: [
      {
        title: "Parcel-Opening Video Requirement",
        paragraphs: [
          "For claims involving damaged, defective, incorrect or incomplete products, customers may be asked to provide a complete 360° parcel-opening video in accordance with our Returns & Exchanges Policy.",
          "The video should show the sealed parcel, shipping label, all sides of the package, opening of the parcel and the issue with the product in one continuous recording.",
          "This requirement helps us investigate and verify delivery-related complaints. It does not limit any rights or remedies available to customers under applicable law.",
        ],
      },
    ],
  },
  {
    title: "11. Customer Responsibilities",
    paragraphs: ["When using Mann Ki Pasand, you agree to:"],
    bullets: [
      "Provide genuine and accurate information.",
      "Place orders only when you intend to complete the purchase.",
      "Make payments using authorised payment methods.",
      "Keep your login and OTP information secure.",
      "Avoid fraudulent orders, false claims or misuse of return and refund facilities.",
      "Avoid uploading unlawful, misleading, abusive or harmful content.",
      "Not attempt unauthorised access to our website, systems or customer information.",
    ],
    note:
      "We may investigate suspected misuse and take appropriate action in accordance with applicable law.",
  },
  {
    title: "12. Intellectual Property",
    paragraphs: [
      "All website content, including the Mann Ki Pasand name, logo, design, graphics, text, layout and original material, is protected by applicable intellectual property laws.",
      "You may not reproduce, copy, distribute, modify or commercially use our website content, branding or materials without prior written permission, except where permitted by law.",
      "Product photographs, descriptions and other seller-provided materials may belong to their respective owners or licensors.",
    ],
  },
  {
    title: "13. Third-Party Sellers and Services",
    paragraphs: [
      "Products may be supplied by independent sellers, and delivery or payment services may be provided by third parties.",
      "We make reasonable efforts to coordinate the shopping experience and resolve customer concerns. However, third-party sellers and service providers may have their own operational processes and obligations.",
      "Nothing in these Terms removes any responsibility or liability that Mann Ki Pasand or a seller has under applicable consumer-protection laws.",
    ],
  },
  {
    title: "14. Website Availability and Security",
    paragraphs: [
      "We aim to keep our website available and functioning properly. However, we do not guarantee uninterrupted or error-free access at all times. Website access may occasionally be affected by:",
    ],
    bullets: [
      "Scheduled maintenance.",
      "Technical issues.",
      "Internet or network disruptions.",
      "Security incidents.",
      "Events beyond our reasonable control.",
    ],
    note:
      "We may update, modify or discontinue website features where reasonably necessary.",
  },
  {
    title: "15. Limitation of Liability",
    paragraphs: [
      "To the extent permitted by applicable law, Mann Ki Pasand will not be responsible for indirect or consequential losses arising from circumstances beyond its reasonable control.",
      "Nothing in these Terms excludes or limits any liability that cannot legally be excluded or limited, including applicable consumer rights and remedies.",
    ],
  },
  {
    title: "16. Privacy and Personal Information",
    paragraphs: [
      "Your use of our website is also governed by our Privacy Policy. Please read it to understand how we collect, use, store and share your personal information.",
    ],
    link: { href: "/privacy-policy", label: "Read the Privacy Policy" },
  },
  {
    title: "17. Changes to These Terms",
    paragraphs: [
      "We may revise these Terms of Service from time to time to reflect changes in our business, website features, services or applicable laws.",
      "Updated terms will be published on this page with a revised “Last Updated” date.",
      "Your continued use of the website after updated terms are published will be subject to applicable legal requirements regarding notice and acceptance.",
    ],
  },
  {
    title: "18. Governing Law and Jurisdiction",
    paragraphs: [
      "These Terms of Service shall be governed by the laws of India.",
      "Subject to applicable consumer-protection laws and the jurisdiction of competent consumer commissions and other authorities, disputes shall be handled by the courts or appropriate forums having jurisdiction under applicable law.",
    ],
  },
];

function TermsContentBlock({ content }: { content: TermsContent }) {
  return (
    <div>
      {content.title && (
        <h3 className="mt-5 font-semibold text-[#4a1727]">{content.title}</h3>
      )}
      {content.paragraphs?.map((paragraph) => (
        <p key={paragraph} className="mt-3 text-sm leading-7 text-gray-600">
          {paragraph}
        </p>
      ))}
      {content.bullets && content.bullets.length > 0 && (
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-6 text-gray-600 marker:text-[#e58a98]">
          {content.bullets.map((bullet) => (
            <li key={bullet}>{bullet}</li>
          ))}
        </ul>
      )}
      {content.steps && content.steps.length > 0 && (
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-6 text-gray-600 marker:font-semibold marker:text-[#8b4654]">
          {content.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      {content.note && (
        <p className="mt-4 border-l-2 border-[#e58a98] bg-[#fff8f0] px-4 py-3 text-sm leading-6 text-[#5b4144]">
          {content.note}
        </p>
      )}
      {content.link && (
        <Link
          href={content.link.href}
          className="mt-4 inline-flex min-h-10 items-center font-semibold text-[#6e263c] underline underline-offset-4 hover:text-[#8b4654]"
        >
          {content.link.label}
        </Link>
      )}
    </div>
  );
}

export default function TermsOfServicePage() {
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
            Mann Ki Pasand
          </p>
          <h1 className="mt-3 font-serif text-3xl text-[#4a1727] sm:text-4xl">
            Terms of Service
          </h1>
        
          <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-gray-600">
            Welcome to Mann Ki Pasand (&ldquo;we&rdquo;, &ldquo;our&rdquo;,
            &ldquo;us&rdquo;). These Terms govern your access to and use of
            this website, including browsing products, creating an account,
            placing orders and using our services.
          </p>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-gray-600">
            By accessing or using our website, you agree to these Terms of
            Service. If you do not agree with these terms, please do not use
            our website.
          </p>
        </header>

        <div className="mt-7 space-y-5">
          {termsSections.map((section) => (
            <section
              key={section.title}
              className="border border-[#eee3da] bg-white p-5 sm:p-7"
            >
              <h2 className="font-serif text-xl text-[#6e263c]">
                {section.title}
              </h2>
              <TermsContentBlock content={section} />
              {section.subsections?.map((subsection) => (
                <TermsContentBlock
                  key={subsection.title}
                  content={subsection}
                />
              ))}
            </section>
          ))}
        </div>

        <footer className="mt-7 border border-[#eadbd3] bg-[#f7eadf] p-6 text-center">
          <p className="font-serif text-lg text-[#4a1727]">Mann Ki Pasand</p>
          <p className="font-serif italic text-[#8b4654]">
            Mera Mann, Meri Pasand
          </p>
          <p className="mt-1 text-sm text-gray-600">
            Your ethnic style destination.
          </p>
        </footer>
      </div>
    </main>
  );
}
