"use client";

import { useRouter } from "next/navigation";
import CustomerAuth, { type RegistrationData } from "./CustomerAuth";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function readApiResponse(response: Response) {
  const payload: unknown = await response.json();
  if (!response.ok) {
    const message =
      isRecord(payload) && typeof payload.message === "string"
        ? payload.message
        : "The request could not be completed. Please try again.";
    throw new Error(message);
  }
  return payload;
}

export default function CustomerAuthIntegration({
  nextPath,
}: {
  nextPath: string;
}) {
  const router = useRouter();

  async function requestOtp(mobile: string) {
    const { error } = await createSupabaseBrowserClient().auth.signInWithOtp({
      phone: `+91${mobile}`,
      options: { shouldCreateUser: true },
    });
    if (error) throw new Error(error.message);
  }

  async function recordOtpSent(mobile: string) {
    const { error } = await createSupabaseBrowserClient().rpc(
      "record_customer_otp_sent",
      { p_mobile: mobile },
    );
    if (error) throw new Error(error.message);
  }

  async function verifyOtp(mobile: string, token: string) {
    const { error } = await createSupabaseBrowserClient().auth.verifyOtp({
      phone: `+91${mobile}`,
      token,
      type: "sms",
    });
    if (error) throw new Error(error.message);
  }

  async function recordOtpVerified(mobile: string) {
    const { error } = await createSupabaseBrowserClient().rpc(
      "record_customer_otp_verified",
      { p_mobile: mobile },
    );
    if (error) throw new Error(error.message);
  }

  async function checkExistingCustomer() {
    const response = await fetch("/api/customer/profile", { cache: "no-store" });
    const payload = await readApiResponse(response);
    if (
      !isRecord(payload) ||
      !isRecord(payload.data) ||
      typeof payload.data.hasProfile !== "boolean"
    ) {
      throw new Error("The customer profile response was invalid.");
    }
    return payload.data.hasProfile;
  }

  async function completeRegistration(data: RegistrationData) {
    const response = await fetch("/api/customer/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    await readApiResponse(response);
  }

  function continueAfterExistingLogin() {
    router.replace(nextPath);
    router.refresh();
  }

  return (
    <CustomerAuth
      onRequestOtp={requestOtp}
      onOtpSent={recordOtpSent}
      onVerifyOtp={verifyOtp}
      onOtpVerified={recordOtpVerified}
      onCheckExistingCustomer={checkExistingCustomer}
      onCompleteRegistration={completeRegistration}
      onExistingCustomerLogin={continueAfterExistingLogin}
      continueHref={nextPath}
    />
  );
}
