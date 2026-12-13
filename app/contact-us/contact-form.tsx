"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

const queryTypes = [
  "Order Related",
  "Payment Related",
  "Shipping & Delivery",
  "Return & Exchange",
  "Cancellation & Refund",
  "Product Related",
  "Account & Login",
  "Other Queries",
] as const;

const orderRelatedQueryTypes = new Set<string>([
  "Order Related",
  "Payment Related",
  "Shipping & Delivery",
  "Return & Exchange",
  "Cancellation & Refund",
]);

type MessagePreview = {
  fullName: string;
  mobile: string;
  email: string;
  queryType: string;
  orderId: string;
  subject: string;
  message: string;
  attachmentName: string;
};

function getFormValue(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export default function ContactForm() {
  const [queryType, setQueryType] = useState("");
  const [mobile, setMobile] = useState("");
  const [preview, setPreview] = useState<MessagePreview | null>(null);
  const orderIdRequired = orderRelatedQueryTypes.has(queryType);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const attachment = formData.get("attachment");

    setPreview({
      fullName: getFormValue(formData, "fullName"),
      mobile,
      email: getFormValue(formData, "email"),
      queryType: getFormValue(formData, "queryType"),
      orderId: getFormValue(formData, "orderId"),
      subject: getFormValue(formData, "subject"),
      message: getFormValue(formData, "message"),
      attachmentName:
        attachment instanceof File && attachment.size > 0
          ? attachment.name
          : "",
    });
  }

  return (
    <div className="mt-7 border border-[#eee3da] bg-white p-5 sm:p-8">
      <h2 className="font-serif text-2xl text-[#6e263c]">
        Send Us a Message
      </h2>
      <p className="mt-2 text-sm leading-6 text-gray-600">
        Fill in the form to preview your message. This preview will not send or
        store your information.
      </p>

      <form
        onSubmit={handleSubmit}
        onChange={() => setPreview(null)}
        className="mt-6 space-y-5"
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block text-sm font-medium text-[#30251f]">
            Full Name <span aria-hidden="true">*</span>
            <input
              required
              autoComplete="name"
              name="fullName"
              type="text"
              className="mt-1 min-h-11 w-full border border-[#e5d8cf] px-3 py-2.5 font-normal outline-none focus:border-[#6e263c]"
            />
          </label>

          <label className="block text-sm font-medium text-[#30251f]">
            Mobile Number <span aria-hidden="true">*</span>
            <span className="mt-1 flex min-h-11 border border-[#e5d8cf] focus-within:border-[#6e263c]">
              <span className="flex items-center border-r border-[#e5d8cf] bg-[#f9f4ef] px-3 font-normal text-gray-600">
                +91
              </span>
              <input
                required
                autoComplete="tel-national"
                inputMode="numeric"
                name="mobile"
                pattern="[0-9]{10}"
                maxLength={10}
                value={mobile}
                onChange={(event) =>
                  setMobile(event.target.value.replace(/\D/g, "").slice(0, 10))
                }
                placeholder="10-digit mobile number"
                title="Enter your 10-digit mobile number."
                className="min-w-0 flex-1 px-3 py-2.5 font-normal outline-none"
              />
            </span>
          </label>

          <label className="block text-sm font-medium text-[#30251f]">
            Email Address
            <input
              autoComplete="email"
              name="email"
              type="email"
              className="mt-1 min-h-11 w-full border border-[#e5d8cf] px-3 py-2.5 font-normal outline-none focus:border-[#6e263c]"
            />
          </label>

          <label className="block text-sm font-medium text-[#30251f]">
            Query Type <span aria-hidden="true">*</span>
            <select
              required
              name="queryType"
              value={queryType}
              onChange={(event) => setQueryType(event.target.value)}
              className="mt-1 min-h-11 w-full border border-[#e5d8cf] bg-white px-3 py-2.5 font-normal outline-none focus:border-[#6e263c]"
            >
              <option value="">Select query type</option>
              {queryTypes.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>

          {orderIdRequired && (
            <label className="block text-sm font-medium text-[#30251f]">
              Order ID <span aria-hidden="true">*</span>
              <input
                required
                name="orderId"
                type="text"
                autoComplete="off"
                maxLength={40}
                className="mt-1 min-h-11 w-full border border-[#e5d8cf] px-3 py-2.5 font-normal outline-none focus:border-[#6e263c]"
              />
            </label>
          )}

          <label className="block text-sm font-medium text-[#30251f]">
            Subject <span aria-hidden="true">*</span>
            <input
              required
              name="subject"
              type="text"
              className="mt-1 min-h-11 w-full border border-[#e5d8cf] px-3 py-2.5 font-normal outline-none focus:border-[#6e263c]"
            />
          </label>
        </div>

        <label className="block text-sm font-medium text-[#30251f]">
          Message <span aria-hidden="true">*</span>
          <textarea
            required
            name="message"
            rows={6}
            className="mt-1 w-full resize-y border border-[#e5d8cf] px-3 py-2.5 font-normal leading-6 outline-none focus:border-[#6e263c]"
          />
        </label>

        <label className="block text-sm font-medium text-[#30251f]">
          Attachment (optional)
          <input
            name="attachment"
            type="file"
            accept=".jpg,.jpeg,.png,.webp,.pdf,.doc,.docx,.txt"
            className="mt-1 block min-h-11 w-full border border-[#e5d8cf] px-3 py-2 font-normal file:mr-3 file:border-0 file:bg-[#f7eadf] file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-[#6e263c]"
          />
          <span className="mt-1 block text-xs font-normal text-gray-500">
            The selected file is shown in the preview only and is not uploaded.
          </span>
        </label>

        <p className="text-sm leading-6 text-gray-600">
          We will use your information to respond to your enquiry. Please read
          our{" "}
          <Link
            href="/privacy-policy"
            className="font-medium text-[#6e263c] underline underline-offset-4"
          >
            Privacy Policy
          </Link>
          .
        </p>

        <button
          type="submit"
          className="min-h-12 w-full bg-[#6e263c] px-5 py-3 text-sm font-semibold tracking-wide text-white transition-colors hover:bg-[#531b2d] sm:w-auto"
        >
          Submit Message (Preview)
        </button>
      </form>

      {preview && (
        <section
          aria-live="polite"
          className="mt-7 border border-[#eadbd3] bg-[#fff8f0] p-5 sm:p-6"
        >
          <h3 className="font-serif text-xl text-[#4a1727]">
            Message Preview
          </h3>
          <p className="mt-2 text-sm leading-6 text-[#5b4144]">
            This message has not been sent or saved. Email or call us using the
            contact details above to send your enquiry.
          </p>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-semibold text-[#4a1727]">Full Name</dt>
              <dd className="mt-1 break-words text-gray-700">
                {preview.fullName}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-[#4a1727]">Mobile Number</dt>
              <dd className="mt-1 break-words text-gray-700">
                +91 {preview.mobile}
              </dd>
            </div>
            {preview.email && (
              <div>
                <dt className="font-semibold text-[#4a1727]">Email Address</dt>
                <dd className="mt-1 break-words text-gray-700">
                  {preview.email}
                </dd>
              </div>
            )}
            <div>
              <dt className="font-semibold text-[#4a1727]">Query Type</dt>
              <dd className="mt-1 break-words text-gray-700">
                {preview.queryType}
              </dd>
            </div>
            {preview.orderId && (
              <div>
                <dt className="font-semibold text-[#4a1727]">Order ID</dt>
                <dd className="mt-1 break-words text-gray-700">
                  {preview.orderId}
                </dd>
              </div>
            )}
            <div>
              <dt className="font-semibold text-[#4a1727]">Subject</dt>
              <dd className="mt-1 break-words text-gray-700">
                {preview.subject}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-[#4a1727]">Attachment</dt>
              <dd className="mt-1 break-words text-gray-700">
                {preview.attachmentName || "None"}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="font-semibold text-[#4a1727]">Message</dt>
              <dd className="mt-1 whitespace-pre-wrap break-words text-gray-700">
                {preview.message}
              </dd>
            </div>
          </dl>
        </section>
      )}
    </div>
  );
}
