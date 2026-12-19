import type { Metadata } from "next";
import Link from "next/link";
import ContactForm from "./contact-form";

export const metadata: Metadata = {
  title: "Contact Us | Mann Ki Pasand",
  description:
    "Contact Mann Ki Pasand by email or phone, or prepare a message preview for your enquiry.",
};

export default function ContactUsPage() {
  return (
    <main className="min-h-screen bg-[#fffdf9] px-4 py-8 text-[#30251f] sm:px-6 sm:py-12">
      <div className="mx-auto max-w-4xl">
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
            We&apos;re Here to Help!
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-gray-600">
            Have a question? We&apos;d love to hear from you. Get in touch with
            Mann Ki Pasand.
          </p>
        </header>

        <section
          aria-label="Contact details"
          className="mt-7 grid gap-5 sm:grid-cols-2"
        >
          <div className="border border-[#eee3da] bg-white p-5 sm:p-7">
            <h2 className="font-serif text-xl text-[#6e263c]">Email Us</h2>
            <a
              href="mailto:apnapitara.admin@gmail.com"
              className="mt-3 inline-block min-h-10 break-all py-2 font-medium text-[#6e263c] underline underline-offset-4 hover:text-[#8b4654]"
            >
              apnapitara.admin@gmail.com
            </a>
          </div>
          <div className="border border-[#eee3da] bg-white p-5 sm:p-7">
            <h2 className="font-serif text-xl text-[#6e263c]">Call Us</h2>
            <a
              href="tel:+918168141869"
              className="mt-3 inline-block min-h-10 py-2 font-medium text-[#6e263c] underline underline-offset-4 hover:text-[#8b4654]"
            >
              +918168141869
            </a>
          </div>
        </section>

        <ContactForm />

        <p className="mt-6 text-center text-xs leading-5 text-gray-500">
          For an actual response, email or call us directly. The on-page form is
          preview-only and does not transmit or store enquiries.
        </p>
      </div>
    </main>
  );
}
