import Link from "next/link";

type FAQQuestion = {
  number: number;
  question: string;
  answer: string;
  steps?: string[];
  bullets?: string[];
};

type FAQSection = {
  title: string;
  questions: FAQQuestion[];
};

const faqSections: FAQSection[] = [
  {
    title: "About Mann Ki Pasand",
    questions: [
      {
        number: 1,
        question: "What is Mann Ki Pasand?",
        answer:
          "Mann Ki Pasand is an online shopping destination bringing together a beautiful collection of women's ethnic wear, sarees, jewellery and selected home and lifestyle products. We bring together products from different sellers so you can explore and shop for your favourite things in one place.",
      },
      {
        number: 2,
        question: "What products can I shop for on Mann Ki Pasand?",
        answer: "You can explore a variety of products, including:",
        bullets: [
          "Women's ethnic suits",
          "Sarees and traditional wear",
          "Other lifestyle products",
        ],
      },
      {
        number: 3,
        question: "Are the products sold directly by Mann Ki Pasand?",
        answer:
          "Mann Ki Pasand is a marketplace that brings products from different sellers together. Products are sourced from our associated sellers, while we help manage the shopping experience and order coordination.",
      },
      {
        number: 4,
        question: "Are the products shown on the website exactly the same as delivered?",
        answer:
          "We make every effort to display accurate product photographs and descriptions. However, slight variations in colour, appearance or texture may occur due to lighting, photography or screen settings. Please read the product description carefully before placing your order.",
      },
    ],
  },
  {
    title: "Ordering and Shopping",
    questions: [
      {
        number: 5,
        question: "How can I place an order?",
        answer: "Follow these simple steps:",
        steps: [
          "Browse the products on Mann Ki Pasand.",
          "Select your favourite product.",
          "Choose the available size, colour or variant, if applicable.",
          "Click Add to Cart or Buy Now.",
          "Enter your mobile number and delivery details.",
          "Complete the payment instructions.",
          "Your order will be processed after payment verification.",
        ],
      },
      {
        number: 6,
        question: "Do I need to create an account before shopping?",
        answer:
          "No. You can browse products and proceed with guest shopping. You may need to verify your mobile number and provide the required delivery details to place an order.",
      },
      {
        number: 7,
        question: "Can I order multiple products together?",
        answer:
          "Yes, you can add multiple available products to your cart and place an order together, subject to product availability and checkout conditions.",
      },
      {
        number: 8,
        question: "Can I modify my order after placing it?",
        answer:
          "Email apnapitara.admin@gmail.com or call +91 8168141869 as soon as possible. Changes may not be possible once an order has been confirmed or dispatched.",
      },
      {
        number: 9,
        question: "How do I know whether a product is available?",
        answer:
          "Product availability is displayed on the product page. Products marked Out of Stock cannot be ordered until they become available again.",
      },
    ],
  },
  {
    title: "Payments",
    questions: [
      {
        number: 10,
        question: "What payment methods are available?",
        answer:
          "Currently, we support advance payment through the UPI payment instructions displayed during checkout.",
      },
      {
        number: 11,
        question: "Is Cash on Delivery (COD) available?",
        answer:
          "No. Currently, Mann Ki Pasand accepts advance payments only. Cash on Delivery is not available.",
      },
      {
        number: 12,
        question: "How do I confirm my payment?",
        answer:
          "The current checkout does not collect a UTR or payment reference. After paying through the displayed UPI instructions, return to checkout and select “I have paid”. The site then shows your order reference with payment verification pending; keep your UPI transaction reference for your records.",
      },
      {
        number: 13,
        question: "What if my payment is deducted but my order is not confirmed?",
        answer:
          "The checkout may show payment verification as pending after you report that you have paid. Keep your order reference and UPI transaction reference, then email apnapitara.admin@gmail.com or call +91 8168141869.",
      },
      {
        number: 14,
        question: "Can I cancel an order after making payment?",
        answer:
          "Cancellation requests depend on the order's processing and dispatch status and are covered by the Returns & Exchanges Policy. Email apnapitara.admin@gmail.com or call +91 8168141869 as soon as possible.",
      },
    ],
  },
  {
    title: "Shipping and Delivery",
    questions: [
      {
        number: 15,
        question: "Where does Mann Ki Pasand deliver?",
        answer:
          "Delivery availability depends on the seller's shipping coverage and the delivery PIN code entered during checkout.",
      },
      {
        number: 16,
        question: "How long will it take to receive my order?",
        answer:
          "Delivery timelines may vary depending on the product, seller location, delivery destination and courier service. The applicable estimated delivery information will be communicated during the ordering process or through order updates.",
      },
      {
        number: 17,
        question: "Will I receive an order confirmation?",
        answer:
          "The current checkout displays an order reference and marks payment verification as pending after you select “I have paid”. The order is not confirmed until payment has been verified.",
      },
      {
        number: 18,
        question: "How can I track my order?",
        answer:
          "Open Track Order, sign in with the registered mobile number using OTP, then enter that mobile number and your order number to view its latest status.",
      },
      {
        number: 19,
        question: "Who will deliver my order?",
        answer:
          "Products are fulfilled by our associated sellers or their delivery partners. Mann Ki Pasand coordinates the order experience and provides customer support.",
      },
      {
        number: 20,
        question: "What should I do if my order is delayed?",
        answer:
          "Keep your order reference and any available delivery information. Check the Track Order page, or email apnapitara.admin@gmail.com or call +91 8168141869 for assistance.",
      },
    ],
  },
  {
    title: "Returns, Exchanges and Refunds",
    questions: [
      {
        number: 21,
        question: "Can I return or exchange a product?",
        answer:
          "Returns and exchanges depend on the product category and eligibility conditions in the Returns & Exchanges Policy. Email apnapitara.admin@gmail.com or call +91 8168141869 to submit a request.",
      },
      {
        number: 22,
        question: "What if I receive a damaged or incorrect product?",
        answer:
          "Keep your order details and take clear photographs or a parcel-opening video of the received product and packaging, where relevant. Email apnapitara.admin@gmail.com or call +91 8168141869 to submit a request.",
        bullets: [
          "Your order number.",
          "Clear photographs of the received product.",
          "Photographs of the packaging, where relevant.",
          "A brief description of the issue.",
        ],
      },
      {
        number: 23,
        question: "Can I return a product if I don't like it?",
        answer:
          "Return eligibility depends on the product category and its conditions in the Returns & Exchanges Policy. Email apnapitara.admin@gmail.com or call +91 8168141869 to ask about eligibility.",
      },
      {
        number: 24,
        question: "How will I receive my refund?",
        answer:
          "Approved refunds are processed through the applicable payment method or an agreed payment channel. The method and timeline are communicated after approval.",
      },
      {
        number: 25,
        question: "How long does a refund take?",
        answer:
          "Refund timelines vary depending on approval, the payment provider and banking process. The applicable timeline is communicated when your refund is approved.",
      },
    ],
  },
  {
    title: "My Account and Profile",
    questions: [
      {
        number: 26,
        question: "How can I access my account?",
        answer:
          "Click My Account and enter your registered mobile number. Complete OTP verification to access your account.",
      },
      {
        number: 27,
        question: "I forgot my password. What should I do?",
        answer:
          "Mann Ki Pasand uses mobile number and OTP-based verification, so you don't need to remember a password.",
      },
      {
        number: 28,
        question: "Can I update my mobile number or delivery address?",
        answer:
          "You can enter or update delivery details during checkout. Updating your registered mobile number through the website is not currently available.",
      },
      {
        number: 29,
        question: "Where can I see my previous orders?",
        answer:
          "An order-history page is not currently available on the customer website.",
      },
    ],
  },
  {
    title: "Contact and Customer Support",
    questions: [
      {
        number: 30,
        question: "How can I contact Mann Ki Pasand?",
        answer:
          "Email apnapitara.admin@gmail.com or call +91 8168141869. The Contact Us message form is a preview only and does not send messages.",
      },
      {
        number: 31,
        question: "How can I stay updated about new collections and offers?",
        answer:
          "Instagram, Facebook and YouTube profile links are not currently configured on the website.",
      },
      {
        number: 32,
        question: "I have another question that is not listed here. What should I do?",
        answer:
          "Email apnapitara.admin@gmail.com or call +91 8168141869. You can also use the Contact Us page to preview a message, but the preview form does not send it.",
      },
    ],
  },
];

export default function FAQPage() {
  return (
    <main className="min-h-screen bg-[#fffdf9] px-4 py-8 text-[#30251f] sm:px-6 sm:py-12">
      <div className="mx-auto max-w-4xl">
        <Link
          href="/"
          className="text-sm font-medium text-[#6e263c] underline underline-offset-4"
        >
          &larr; Back to home
        </Link>

        <header className="mt-8 border border-[#eadbd3] bg-[#f7eadf] px-5 py-10 text-center sm:px-10 sm:py-14">
          <p className="text-xs font-semibold tracking-[0.2em] text-[#8b4654]">
            CUSTOMER CARE
          </p>
          <h1 className="mt-3 font-serif text-3xl text-[#4a1727] sm:text-4xl">
            Frequently Asked Questions
          </h1>
          <p className="mt-4 font-serif text-lg text-[#6e263c]">
            Welcome to Mann Ki Pasand – Mera Mann, Meri Pasand!
          </p>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-gray-600">
            We want to make your shopping experience simple, convenient and
            enjoyable. Here are answers to some common questions.
          </p>
        </header>

        <div className="mt-8 space-y-6">
          {faqSections.map((section) => (
            <section
              key={section.title}
              className="border border-[#eee3da] bg-white p-5 sm:p-7"
            >
              <h2 className="font-serif text-2xl text-[#6e263c]">
                {section.title}
              </h2>
              <div className="mt-4 divide-y divide-[#eee3da]">
                {section.questions.map((item) => (
                  <details key={item.number} className="group py-4">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 font-medium text-[#39272b] marker:hidden focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#6e263c] [&::-webkit-details-marker]:hidden">
                      <span>
                        <span className="mr-2 text-[#8b4654]">
                          Q{item.number}.
                        </span>
                        {item.question}
                      </span>
                      <span
                        aria-hidden="true"
                        className="shrink-0 text-xl text-[#8b4654] transition-transform group-open:rotate-45"
                      >
                        +
                      </span>
                    </summary>
                    <div className="mt-3 space-y-3 pr-7 text-sm leading-7 text-gray-600">
                      <p>{item.answer}</p>
                      {item.steps && (
                        <ol className="list-inside list-decimal space-y-1">
                          {item.steps.map((step) => (
                            <li key={step}>{step}</li>
                          ))}
                        </ol>
                      )}
                      {item.bullets && (
                        <ul className="list-inside list-disc space-y-1">
                          {item.bullets.map((bullet) => (
                            <li key={bullet}>{bullet}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>

        <footer className="py-10 text-center">
          <p className="font-serif text-xl text-[#6e263c]">Mann Ki Pasand</p>
          <p className="mt-1 font-serif italic text-[#8b4654]">
            Mera Mann, Meri Pasand.
          </p>
          <p className="mt-2 text-sm text-gray-600">
            Your ethnic style destination.
          </p>
        </footer>
      </div>
    </main>
  );
}
