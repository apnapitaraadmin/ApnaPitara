import type { Metadata } from "next";
import Link from "next/link";

type PolicyContent = {
  title?: string;
  paragraphs?: string[];
  bullets?: string[];
  note?: string;
};

type PolicySection = PolicyContent & {
  title: string;
  subsections?: PolicyContent[];
};

export const metadata: Metadata = {
  title: "Privacy Policy | Mann Ki Pasand",
  description:
    "Learn how Mann Ki Pasand collects, uses, stores and protects personal information.",
};

const policySections: PolicySection[] = [
  {
    title: "1. Information We Collect",
    paragraphs: ["We may collect the following information when you use our website:"],
    subsections: [
      {
        title: "A. Personal Information",
        bullets: [
          "First name and last name.",
          "Mobile number.",
          "Email address, if provided.",
          "Delivery address, including PIN code, state, district, town and locality.",
        ],
      },
      {
        title: "B. Account Information",
        bullets: [
          "Mobile number used for registration and login.",
          "OTP verification information.",
          "Account and profile details.",
        ],
      },
      {
        title: "C. Order Information",
        bullets: [
          "Products purchased, quantities and order details.",
          "Order number and order history.",
          "Delivery address and contact details.",
          "Order status, shipping and return-related information.",
        ],
      },
      {
        title: "D. Payment Information",
        paragraphs: [
          "We currently support payment through UPI or other payment methods displayed on our website. For manual UPI payment verification, we may collect:",
        ],
        bullets: [
          "UPI transaction reference number (UTR).",
          "Payment confirmation details.",
          "Relevant payment-related information submitted by you.",
        ],
        note:
          "We do not ask you to share your UPI PIN, ATM PIN, internet banking password or OTP received from your bank.",
      },
      {
        title: "E. Technical Information",
        paragraphs: [
          "When you visit our website, certain technical information may be collected automatically, such as:",
        ],
        bullets: [
          "IP address.",
          "Browser type and device information.",
          "Operating system.",
          "Website usage and interaction information.",
          "Cookies or similar technologies, where enabled.",
        ],
      },
    ],
  },
  {
    title: "2. How We Use Your Information",
    paragraphs: [
      "We use your information for legitimate business and service-related purposes, including:",
    ],
    bullets: [
      "Creating and managing your customer account.",
      "Verifying your mobile number through OTP.",
      "Processing and confirming your orders.",
      "Verifying payments and transaction references.",
      "Sharing delivery details with the relevant seller or delivery partner.",
      "Providing order updates and delivery notifications.",
      "Managing cancellations, returns, exchanges and refunds.",
      "Responding to customer queries and complaints.",
      "Improving our website, services and shopping experience.",
      "Detecting suspicious activity, preventing fraud and maintaining website security.",
      "Sending promotional communications where you have provided the required consent.",
    ],
  },
  {
    title: "3. Sharing Your Information",
    paragraphs: [
      "We do not sell your personal information to third parties. However, we may share relevant information with trusted service providers when necessary to operate our business and fulfil your orders.",
    ],
    subsections: [
      {
        title: "A. Sellers",
        paragraphs: [
          "As Mann Ki Pasand operates as a marketplace, relevant order information, such as your name, contact number, ordered products and delivery address, may be shared with the seller responsible for fulfilling your order.",
        ],
      },
      {
        title: "B. Delivery Partners",
        paragraphs: [
          "Your name, mobile number and delivery address may be shared with delivery partners or logistics providers to complete delivery.",
        ],
      },
      {
        title: "C. Payment Service Providers",
        paragraphs: [
          "Relevant payment and transaction information may be processed or shared with payment service providers to facilitate or verify payments.",
        ],
      },
      {
        title: "D. Technology and Service Providers",
        paragraphs: [
          "We may use third-party providers for website hosting, database management, authentication, security, analytics and customer support.",
        ],
      },
      {
        title: "E. Legal and Regulatory Authorities",
        paragraphs: [
          "We may disclose information when required by applicable laws, legal processes, court orders or government authorities.",
        ],
      },
    ],
    note:
      "We expect service providers who process personal information on our behalf to handle it responsibly and securely.",
  },
  {
    title: "4. Cookies and Tracking Technologies",
    paragraphs: [
      "Our website may use cookies and similar technologies to:",
    ],
    bullets: [
      "Maintain website functionality.",
      "Remember certain user preferences.",
      "Improve website performance.",
      "Understand how visitors interact with our website.",
      "Support security and fraud prevention.",
    ],
    note:
      "You can manage or disable cookies through your browser settings. However, disabling certain cookies may affect some website features.",
  },
  {
    title: "5. Data Storage and Security",
    paragraphs: [
      "We take reasonable technical and organisational measures to protect your personal information against unauthorised access, misuse, alteration, disclosure or loss. These measures may include:",
    ],
    bullets: [
      "Secure authentication and OTP verification.",
      "Access restrictions for administrative systems.",
      "Secure database and hosting configurations.",
      "Appropriate safeguards for data transmission and storage.",
      "Monitoring and measures to identify suspicious activity.",
    ],
    note:
      "However, no website, electronic transmission or storage system can be guaranteed to be completely secure.",
  },
  {
    title: "6. How Long We Retain Your Information",
    paragraphs: [
      "We retain your personal information only for as long as reasonably necessary to:",
    ],
    bullets: [
      "Maintain your customer account.",
      "Process and fulfil orders.",
      "Manage payments, returns, exchanges and refunds.",
      "Resolve customer disputes and complaints.",
      "Meet applicable legal, tax, accounting and regulatory requirements.",
      "Protect our legitimate business interests and prevent fraud.",
    ],
    note:
      "When information is no longer required, we will take appropriate steps to delete or anonymise it, subject to applicable legal requirements.",
  },
  {
    title: "7. Your Privacy Rights and Choices",
    paragraphs: [
      "Subject to applicable law, you may have the right to:",
    ],
    bullets: [
      "Request information about the personal data we process about you.",
      "Request correction of inaccurate or incomplete information.",
      "Request deletion of personal information where legally permitted.",
      "Withdraw consent for processing where consent is the basis for processing.",
      "Raise a concern or complaint regarding the handling of your personal information.",
      "Nominate another individual to exercise applicable rights on your behalf, where permitted by law.",
    ],
    note:
      "For privacy-related requests, email apnapitara.admin@gmail.com or call +91 8168141869. The Contact Us message form is preview-only and does not send enquiries. Withdrawing consent or requesting deletion may affect our ability to provide certain services or complete an existing order. We may retain information where required or permitted by law.",
  },
  {
    title: "8. Promotional Communications",
    paragraphs: [
      "We may send you promotional messages, offers, updates and information about new products through SMS, WhatsApp, email or other communication channels where you have provided the required consent.",
      "You can opt out of promotional communications at any time by following the unsubscribe instructions, where available, or contacting us.",
      "Please note that essential service communications, such as OTPs, payment confirmations and order or delivery updates, may still be sent when necessary.",
    ],
  },
  {
    title: "9. Third-Party Websites and Services",
    paragraphs: [
      "Our website may contain links to third-party websites, social media platforms or payment services.",
      "We are not responsible for the privacy practices, content or security of external websites. We recommend reviewing their privacy policies before sharing your personal information with them.",
    ],
  },
  {
    title: "10. Children's Privacy",
    paragraphs: [
      "Our website and services are not intended to knowingly collect personal information directly from children under the age of 18 without appropriate involvement or consent of a parent or lawful guardian, where required by law.",
      "If you believe that a child has provided personal information to us without appropriate authorisation, please contact us so that we can review the matter and take appropriate action.",
    ],
  },
  {
    title: "11. Changes to This Privacy Policy",
    paragraphs: [
      "We may update this Privacy Policy from time to time to reflect changes in our business operations, website features, technology or applicable laws.",
      "Any updated version will be published on this page with a revised “Last Updated” date. We encourage you to review this page periodically.",
    ],
  },
];

function PolicyContentBlock({ content }: { content: PolicyContent }) {
  return (
    <div>
      {content.title && (
        <h3 className="mt-5 font-semibold text-[#4a1727]">{content.title}</h3>
      )}
      {content.paragraphs?.map((paragraph) => (
        <p
          key={paragraph}
          className="mt-3 text-sm leading-7 text-gray-600"
        >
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
      {content.note && (
        <p className="mt-4 border-l-2 border-[#e58a98] bg-[#fff8f0] px-4 py-3 text-sm leading-6 text-[#5b4144]">
          {content.note}
        </p>
      )}
    </div>
  );
}

export default function PrivacyPolicyPage() {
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
            Privacy Policy
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-gray-600">
            Welcome to Mann Ki Pasand (&ldquo;we&rdquo;, &ldquo;our&rdquo;,
            &ldquo;us&rdquo;). We respect your privacy and are committed to
            protecting the personal information you share with us. This
            Privacy Policy explains how Mann Ki Pasand collects, uses, stores,
            shares and protects your personal information when you visit our
            website, create an account, place an order or contact us.
          </p>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-gray-600">
            By using our website, you acknowledge that you have read this
            Privacy Policy.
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
              <PolicyContentBlock content={section} />
              {section.subsections?.map((subsection) => (
                <PolicyContentBlock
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
