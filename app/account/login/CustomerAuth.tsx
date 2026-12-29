"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  CUSTOMER_LOCALITY_MAX_LENGTH,
  CUSTOMER_LOCALITY_MIN_LENGTH,
  CUSTOMER_NAME_MAX_LENGTH,
  isValidCustomerLocality,
  isValidCustomerName,
  sanitizeCustomerLocality,
  sanitizeCustomerName,
} from "@/lib/customer-profile-validation";
import "./CustomerAuth.css";

type AuthStep = "mobile" | "otp" | "signup" | "complete";

const OTP_LENGTH = 6;
const OTP_RESEND_DELAY_MS = 60_000;
const OTP_VALIDITY_MS = 5 * 60_000;
const MAX_OTP_RESENDS = 3;
const MAX_INCORRECT_OTP_ATTEMPTS = 5;

type PostOffice = {
  Name: string;
  District: string;
  State: string;
  Block?: string;
  BranchType?: string;
};

export type RegistrationData = {
  firstName: string;
  lastName: string;
  mobile: string;
  pincode: string;
  state: string;
  district: string;
  town: string;
  locality: string;
};

type CustomerAuthProps = {
  /** Connect this to your Supabase phone OTP request. */
  onRequestOtp: (mobile: string) => Promise<void>;
  /** Record that Supabase accepted an OTP send request. */
  onOtpSent: (mobile: string) => Promise<void>;
  /** Connect this to Supabase verifyOtp. */
  onVerifyOtp: (mobile: string, otp: string) => Promise<void>;
  /** Record successful OTP verification. */
  onOtpVerified: (mobile: string) => Promise<void>;
  /** Check for a customer profile only after the phone has been verified. */
  onCheckExistingCustomer: () => Promise<boolean>;
  /** Save the profile against the authenticated Supabase user ID. */
  onCompleteRegistration: (data: RegistrationData) => Promise<void>;
  /** Called after an existing customer has successfully verified OTP. */
  onExistingCustomerLogin?: () => void;
  continueHref?: string;
};

const initialRegistration: RegistrationData = {
  firstName: "",
  lastName: "",
  mobile: "",
  pincode: "",
  state: "",
  district: "",
  town: "",
  locality: "",
};

const registrationFieldLabels: Record<keyof RegistrationData, string> = {
  firstName: "First name",
  lastName: "Last name",
  mobile: "Mobile number",
  pincode: "PIN code",
  state: "State",
  district: "District",
  town: "Town / post office",
  locality: "Locality / area / village",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parsePostOffices(value: unknown): PostOffice[] {
  if (!Array.isArray(value) || !isRecord(value[0]) || value[0].Status !== "Success") {
    return [];
  }
  if (!Array.isArray(value[0].PostOffice)) return [];

  return value[0].PostOffice.flatMap((office): PostOffice[] => {
    if (
      !isRecord(office) ||
      typeof office.Name !== "string" ||
      typeof office.District !== "string" ||
      typeof office.State !== "string"
    ) {
      return [];
    }
    return [{
      Name: office.Name,
      District: office.District,
      State: office.State,
      ...(typeof office.Block === "string" ? { Block: office.Block } : {}),
    }];
  });
}

function formatCountdown(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

export default function CustomerAuth({
  onRequestOtp,
  onOtpSent,
  onVerifyOtp,
  onOtpVerified,
  onCheckExistingCustomer,
  onCompleteRegistration,
  onExistingCustomerLogin,
  continueHref = "/",
}: CustomerAuthProps) {
  const [step, setStep] = useState<AuthStep>("mobile");
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");
  const [form, setForm] = useState<RegistrationData>(initialRegistration);
  const [townOptions, setTownOptions] = useState<string[]>([]);
  const [pinStatus, setPinStatus] = useState("");
  const [pinLoading, setPinLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [otpVerified, setOtpVerified] = useState(false);
  const [resendAvailableAt, setResendAvailableAt] = useState<number | null>(null);
  const [otpExpiresAt, setOtpExpiresAt] = useState<number | null>(null);
  const [resendAttempts, setResendAttempts] = useState(0);
  const [incorrectOtpAttempts, setIncorrectOtpAttempts] = useState(0);
  const [clock, setClock] = useState(() => Date.now());
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof RegistrationData | "otp", string>>
  >({});

  const normalizedMobile = mobile.replace(/\D/g, "");
  const validMobile = /^[6-9]\d{9}$/.test(normalizedMobile);
  const validPincode = /^\d{6}$/.test(form.pincode);
  const maskedMobile = normalizedMobile.replace(/^(\d{2})\d{6}(\d{2})$/, "$1******$2");
  const resendSecondsRemaining =
    resendAvailableAt === null
      ? 0
      : Math.max(0, Math.ceil((resendAvailableAt - clock) / 1000));
  const otpSecondsRemaining =
    otpExpiresAt === null ? 0 : Math.max(0, Math.ceil((otpExpiresAt - clock) / 1000));

  useEffect(() => {
    if (step !== "otp") return;
    const intervalId = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(intervalId);
  }, [step]);

  function updateField<K extends keyof RegistrationData>(
    field: K,
    value: RegistrationData[K]
  ) {
    setForm((current) => ({
      ...current,
      [field]: value,
      ...(field === "pincode" ? { state: "", district: "", town: "" } : {}),
    }));
    if (field === "pincode") {
      setTownOptions([]);
      setPinStatus("");
      setPinLoading(false);
    }
    setFieldErrors((current) => ({
      ...current,
      [field]: undefined,
      ...(field === "pincode"
        ? { state: undefined, district: undefined, town: undefined }
        : {}),
    }));
    setError("");
  }

  async function requestOtp(event: FormEvent) {
    event.preventDefault();
    setError("");
    setFieldErrors({});
    if (!validMobile) {
      setFieldErrors({ mobile: "Please enter a valid 10-digit mobile number." });
      return;
    }
    setBusy(true);
    setOtpVerified(false);
    try {
      await onRequestOtp(normalizedMobile);
      let trackingError = "";
      try {
        await onOtpSent(normalizedMobile);
      } catch (e) {
        trackingError = e instanceof Error ? e.message : "Unknown tracking error.";
        console.error("OTP was sent, but its status could not be recorded.", e);
      }
      setForm((current) => ({ ...current, mobile: normalizedMobile }));
      const now = Date.now();
      setOtp("");
      setResendAttempts(0);
      setIncorrectOtpAttempts(0);
      setResendAvailableAt(now + OTP_RESEND_DELAY_MS);
      setOtpExpiresAt(now + OTP_VALIDITY_MS);
      setClock(now);
      setError(
        trackingError
          ? `OTP was sent, but its status could not be recorded: ${trackingError}`
          : "",
      );
      setStep("otp");
    } catch (e) {
      setError(e instanceof Error ? e.message : "OTP could not be sent. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function resendOtp() {
    if (
      busy ||
      otpVerified ||
      resendSecondsRemaining > 0 ||
      resendAttempts >= MAX_OTP_RESENDS
    ) {
      return;
    }

    setBusy(true);
    setError("");
    setFieldErrors({});
    try {
      await onRequestOtp(normalizedMobile);
      let trackingError = "";
      try {
        await onOtpSent(normalizedMobile);
      } catch (e) {
        trackingError = e instanceof Error ? e.message : "Unknown tracking error.";
        console.error("Resent OTP status could not be recorded.", e);
      }
      const now = Date.now();
      setOtp("");
      setIncorrectOtpAttempts(0);
      setResendAttempts((current) => current + 1);
      setResendAvailableAt(now + OTP_RESEND_DELAY_MS);
      setOtpExpiresAt(now + OTP_VALIDITY_MS);
      setClock(now);
      setError(
        trackingError
          ? `OTP was sent, but its status could not be recorded: ${trackingError}`
          : "",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "OTP could not be sent. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyOtp(event: FormEvent) {
    event.preventDefault();
    setError("");
    setFieldErrors({});
    if (otpVerified) {
      setBusy(true);
      try {
        await continueAfterVerification();
      } finally {
        setBusy(false);
      }
      return;
    }
    if (otpExpiresAt === null || clock >= otpExpiresAt) {
      setError("This OTP has expired. Request a new OTP to continue.");
      return;
    }
    if (incorrectOtpAttempts >= MAX_INCORRECT_OTP_ATTEMPTS) {
      setError("Maximum incorrect attempts reached. Request a new OTP to try again.");
      return;
    }
    if (otp.length !== OTP_LENGTH || !/^\d+$/.test(otp)) {
      setFieldErrors({ otp: `OTP must be exactly ${OTP_LENGTH} digits.` });
      return;
    }
    setBusy(true);
    try {
      try {
        await onVerifyOtp(normalizedMobile, otp);
      } catch (e) {
        const attempts = incorrectOtpAttempts + 1;
        setIncorrectOtpAttempts(attempts);
        setError(
          attempts >= MAX_INCORRECT_OTP_ATTEMPTS
            ? "Maximum incorrect attempts reached. Request a new OTP to try again."
            : e instanceof Error
              ? e.message
              : "The OTP is incorrect or expired.",
        );
        return;
      }

      setOtpVerified(true);
      try {
        await onOtpVerified(normalizedMobile);
      } catch (e) {
        const trackingError = e instanceof Error ? e.message : "Unknown tracking error.";
        console.error("OTP was verified, but its status could not be recorded.", e);
        setError(
          `Your mobile number is verified, but its status could not be recorded: ${trackingError}. Select Continue to proceed.`,
        );
        return;
      }
      await continueAfterVerification();
    } finally {
      setBusy(false);
    }
  }

  async function continueAfterVerification() {
    setError("");
    try {
      if (await onCheckExistingCustomer()) {
        onExistingCustomerLogin?.();
        setStep("complete");
      } else {
        setForm((current) => ({ ...current, mobile: normalizedMobile }));
        setStep("signup");
      }
    } catch (e) {
      setStep("otp");
      setError(
        e instanceof Error
          ? e.message
          : "Your verified account could not be checked. Please try again.",
      );
    }
  }
  // India Post public lookup: the PIN code returns post offices with district/state
  // and the available post-office names used here as town suggestions.
  useEffect(() => {
    if (!validPincode) return;

    let cancelled = false;
    const controller = new AbortController();

    async function lookupPincode() {
      setPinLoading(true);
      setPinStatus("");
      try {
        const response = await fetch(
          `https://api.postalpincode.in/pincode/${form.pincode}`,
          { signal: controller.signal }
        );
        if (!response.ok) throw new Error("Pincode lookup is temporarily unavailable.");
        const result: unknown = await response.json();
        const offices = parsePostOffices(result);

        if (!offices.length) {
          if (!cancelled) {
            setTownOptions([]);
            setForm((current) => ({ ...current, state: "", district: "", town: "" }));
            setPinStatus("We couldn't find this PIN code. Please check and try again.");
          }
          return;
        }

        const states = [...new Set(offices.map((office) => office.State).filter(Boolean))];
        const districts = [...new Set(offices.map((office) => office.District).filter(Boolean))];
        const towns = [...new Set(offices.map((office) => office.Name).filter(Boolean))].sort();

        if (!cancelled) {
          setTownOptions(towns);
          setForm((current) => ({
            ...current,
            state: states[0] ?? "",
            district: districts[0] ?? "",
            town: towns.includes(current.town) ? current.town : "",
          }));
          setPinStatus(
            states.length > 1 || districts.length > 1
              ? "More than one area is associated with this PIN code. Please confirm the suggestions."
              : "Location found. Please select your town/post office."
          );
        }
      } catch {
        if (!cancelled && !controller.signal.aborted) {
          setPinStatus("Couldn't fetch location details. You can try again or contact support.");
        }
      } finally {
        if (!cancelled) setPinLoading(false);
      }
    }

    const timeoutId = window.setTimeout(() => {
      void lookupPincode();
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [form.pincode, validPincode]);

  async function submitRegistration(event: FormEvent) {
    event.preventDefault();
    setError("");
    const errors: Partial<Record<keyof RegistrationData, string>> = {};
    for (const [field, label] of Object.entries(registrationFieldLabels) as [
      keyof RegistrationData,
      string,
    ][]) {
      if (!form[field].trim()) errors[field] = `${label} is required.`;
    }
    if (form.firstName.trim() && !isValidCustomerName(form.firstName)) {
      errors.firstName = `Use letters and spaces only, up to ${CUSTOMER_NAME_MAX_LENGTH} characters.`;
    }
    if (form.lastName.trim() && !isValidCustomerName(form.lastName)) {
      errors.lastName = `Use letters and spaces only, up to ${CUSTOMER_NAME_MAX_LENGTH} characters.`;
    }
    if (form.locality.trim()) {
      if (form.locality.trim().length < CUSTOMER_LOCALITY_MIN_LENGTH) {
        errors.locality = `Locality must be at least ${CUSTOMER_LOCALITY_MIN_LENGTH} characters.`;
      } else if (form.locality.length > CUSTOMER_LOCALITY_MAX_LENGTH) {
        errors.locality = `Locality must be no more than ${CUSTOMER_LOCALITY_MAX_LENGTH} characters.`;
      } else if (!isValidCustomerLocality(form.locality)) {
        errors.locality =
          "Use letters, numbers, spaces, hyphens, commas, / or .; include at least one letter or number.";
      }
    }
    if (form.pincode && !validPincode) {
      errors.pincode = "PIN code must be exactly 6 digits.";
    }
    if (form.mobile && !/^[6-9]\d{9}$/.test(form.mobile)) {
      errors.mobile = "Please enter a valid 10-digit mobile number.";
    }
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }
    setBusy(true);
    try {
      await onCompleteRegistration(form);
      setStep("complete");
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't create your account. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mp-auth-page">
      <section className="mp-brand-panel" aria-label="Mann Ki Pasand">
        <div className="mp-brand">
          <span className="mp-brand-mark" aria-hidden="true">♡</span>
          <div className="mp-brand-name">Mann Ki Pasand</div>
          <div className="mp-tagline">-Mera Mann, Meri Pasand-</div>
        </div>
        <div className="mp-brand-message">
          <h1>Aapki pasand ki duniya<br />ab aur bhi aasaan!</h1>
        </div>
        <div className="mp-benefits">
          <div><span>♡</span><p>Ethnic wear<br />&amp; more</p></div>
          <div><span>✓</span><p>Easy &amp; secure<br />shopping</p></div>
          <div><span>♡</span><p>For every<br />women</p></div>
        </div>
        <div className="mp-brand-footer">Aapki Khushi,♡ Online!.</div>
      </section>

      <section className="mp-form-panel">
        <div className="mp-form-topline">
          <span className="mp-step-label">Aapki Shopping, Aapke Naam</span>
          <a href={continueHref} className="mp-continue-link">
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    className="h-5 w-5"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M5 8h14l1 12H4L5 8Z" />
    <path d="M9 9V6a3 3 0 0 1 6 0v3" />
  </svg>

  <span>Continue shopping </span>
  <span aria-hidden="true" >&gt;</span>
</a>
         
        </div>

        {step === "mobile" && (
          <form onSubmit={requestOtp} className="mp-form" noValidate>
            <h2>Welcome!</h2>
            <p className="mp-intro">Your shopping journey starts here.</p>
            <label className="mp-label" htmlFor="mobile">Mobile number *</label>
            <div className="mp-phone-input">
              <span>+91</span>
              <input
                id="mobile"
                aria-invalid={Boolean(fieldErrors.mobile)}
                aria-describedby={fieldErrors.mobile ? "mobile-error" : undefined}
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="10-digit mobile number"
                required
                value={mobile}
                onChange={(e) => {
                  setMobile(e.target.value.replace(/\D/g, "").slice(0, 10));
                  setFieldErrors((current) => ({ ...current, mobile: undefined }));
                  setError("");
                }}
              />
            </div>
            {fieldErrors.mobile && <p id="mobile-error" className="mp-error" role="alert">{fieldErrors.mobile}</p>}
            <p className="mp-helper">OTP will be sent to your mobile number.</p>
            {error && <p className="mp-error" role="alert">{error}</p>}
            <button className="mp-primary-button" disabled={busy}>
              {busy ? "Please wait..." : "Get OTP"}
            </button>
            <p className="mp-privacy">Your data is safe with us.</p>
          </form>
        )}

        {step === "otp" && (
          <form onSubmit={verifyOtp} className="mp-form" noValidate>
            <h2>Verify your mobile number</h2>
            <p className="mp-intro">+91 {maskedMobile}</p>
            <label className="mp-label" htmlFor="otp">Enter 6-digit OTP sent to this mobile number*</label>
            <input
              id="otp"
              className="mp-text-input mp-otp-input"
              aria-invalid={Boolean(fieldErrors.otp)}
              aria-describedby={fieldErrors.otp ? "otp-error" : undefined}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern={`[0-9]{${OTP_LENGTH}}`}
              placeholder="Enter 6-digit OTP"
              required
              maxLength={OTP_LENGTH}
              value={otp}
              onChange={(e) => {
                setOtp(e.target.value.replace(/\D/g, "").slice(0, OTP_LENGTH));
                setFieldErrors((current) => ({ ...current, otp: undefined }));
                setError("");
              }}
            />
            {fieldErrors.otp && <p id="otp-error" className="mp-error" role="alert">{fieldErrors.otp}</p>}
            <p className="mp-field-hint" role="timer">
              {otpVerified
                ? "Your mobile number is verified."
                : otpSecondsRemaining > 0
                  ? `OTP expires in ${formatCountdown(otpSecondsRemaining)}.`
                  : "OTP expired. Request a new OTP to continue."}
            </p>
            {error && <p className="mp-error" role="alert">{error}</p>}
            <button
              className="mp-text-button"
              type="button"
              onClick={resendOtp}
              disabled={
                busy ||
                otpVerified ||
                resendSecondsRemaining > 0 ||
                resendAttempts >= MAX_OTP_RESENDS
              }
            >
              {resendAttempts >= MAX_OTP_RESENDS
                ? "Resend limit reached"
                : resendSecondsRemaining > 0
                  ? `Resend OTP in 00:${String(resendSecondsRemaining).padStart(2, "0")}`
                  : "Resend OTP"}
            </button>
            <button
              className="mp-primary-button"
              disabled={
                busy ||
                (!otpVerified &&
                  (otpSecondsRemaining === 0 ||
                    incorrectOtpAttempts >= MAX_INCORRECT_OTP_ATTEMPTS))
              }
            >
              {busy ? "Verifying..." : otpVerified ? "Continue" : "Verify OTP"}
            </button>
            <button type="button" className="mp-text-button" onClick={() => { setStep("mobile"); setMobile(""); setOtp(""); setOtpVerified(false); setFieldErrors({}); setError(""); }}>
              Change mobile number
            </button>
          </form>
        )}

        {step === "signup" && (
          <form onSubmit={submitRegistration} className="mp-form" noValidate>
            <h2>Let&apos;s get to know you!</h2>
            <p className="mp-intro">Enter your details to start shopping.</p>

            <div className="mp-field-grid">
              <div>
                <label className="mp-label" htmlFor="firstName">First name *</label>
                <input id="firstName" className="mp-text-input" aria-invalid={Boolean(fieldErrors.firstName)} aria-describedby={fieldErrors.firstName ? "firstName-error" : undefined} autoComplete="given-name" maxLength={CUSTOMER_NAME_MAX_LENGTH} value={form.firstName} onChange={(e) => updateField("firstName", sanitizeCustomerName(e.target.value))} placeholder="First name" required />
                {fieldErrors.firstName && <p id="firstName-error" className="mp-error" role="alert">{fieldErrors.firstName}</p>}
              </div>
              <div>
                <label className="mp-label" htmlFor="lastName">Last name *</label>
                <input id="lastName" className="mp-text-input" aria-invalid={Boolean(fieldErrors.lastName)} aria-describedby={fieldErrors.lastName ? "lastName-error" : undefined} autoComplete="family-name" maxLength={CUSTOMER_NAME_MAX_LENGTH} value={form.lastName} onChange={(e) => updateField("lastName", sanitizeCustomerName(e.target.value))} placeholder="Last name" required />
                {fieldErrors.lastName && <p id="lastName-error" className="mp-error" role="alert">{fieldErrors.lastName}</p>}
              </div>
            </div>

            <div>
              <label className="mp-label" htmlFor="verifiedMobile">Mobile number * <span className="mp-verified">✓ Verified</span></label>
              <input
                id="verifiedMobile"
                className="mp-text-input mp-disabled-input"
                value={`+91 ${form.mobile}`}
                readOnly
                aria-readonly="true"
                title="This mobile number has been verified and cannot be edited here."
              />
              <p className="mp-field-hint">Verified number · <button type="button" className="mp-inline-button" onClick={() => { setStep("mobile"); setMobile(""); setOtp(""); setOtpVerified(false); setFieldErrors({}); setError(""); }}>Change number</button></p>
            </div>

            <div>
              <label className="mp-label" htmlFor="pincode">PIN code *</label>
              <input
                id="pincode"
                className="mp-text-input"
                aria-invalid={Boolean(fieldErrors.pincode)}
                aria-describedby={fieldErrors.pincode ? "pincode-error" : undefined}
                inputMode="numeric"
                autoComplete="postal-code"
                placeholder="Enter 6-digit PIN code"
                value={form.pincode}
                onChange={(e) => updateField("pincode", e.target.value.replace(/\D/g, "").slice(0, 6))}
                required
              />
              {fieldErrors.pincode && <p id="pincode-error" className="mp-error" role="alert">{fieldErrors.pincode}</p>}
              {pinLoading && <p className="mp-field-hint">Finding your location...</p>}
              {!pinLoading && pinStatus && <p className={pinStatus.startsWith("We couldn't") || pinStatus.startsWith("Couldn't") ? "mp-error" : "mp-field-hint"}>{pinStatus}</p>}
            </div>

            <div className="mp-field-grid">
              <div>
                <label className="mp-label" htmlFor="state">State *</label>
                <input id="state" className="mp-text-input mp-auto-filled" aria-invalid={Boolean(fieldErrors.state)} aria-describedby={fieldErrors.state ? "state-error" : undefined} value={form.state} readOnly placeholder="Auto-filled from PIN code" required />
                {fieldErrors.state && <p id="state-error" className="mp-error" role="alert">{fieldErrors.state}</p>}
              </div>
              <div>
                <label className="mp-label" htmlFor="district">District *</label>
                <input id="district" className="mp-text-input mp-auto-filled" aria-invalid={Boolean(fieldErrors.district)} aria-describedby={fieldErrors.district ? "district-error" : undefined} value={form.district} readOnly placeholder="Auto-filled from PIN code" required />
                {fieldErrors.district && <p id="district-error" className="mp-error" role="alert">{fieldErrors.district}</p>}
              </div>
            </div>

            <div>
              <label className="mp-label" htmlFor="town">Town / Post office *</label>
              <select id="town" className="mp-text-input" aria-invalid={Boolean(fieldErrors.town)} aria-describedby={fieldErrors.town ? "town-error" : undefined} value={form.town} onChange={(e) => updateField("town", e.target.value)} disabled={!townOptions.length} required>
                <option value="">{townOptions.length ? "Select your town / post office" : "Enter a valid PIN code first"}</option>
                {townOptions.map((town) => <option key={town} value={town}>{town}</option>)}
              </select>
              {fieldErrors.town && <p id="town-error" className="mp-error" role="alert">{fieldErrors.town}</p>}
              <p className="mp-field-hint">Choose the closest town or post office for your PIN code.</p>
            </div>

            <div>
              <label className="mp-label" htmlFor="locality">Locality / Area / Village *</label>
              <input id="locality" className="mp-text-input" aria-invalid={Boolean(fieldErrors.locality)} aria-describedby={fieldErrors.locality ? "locality-error" : undefined} autoComplete="address-line2" maxLength={CUSTOMER_LOCALITY_MAX_LENGTH} value={form.locality} onChange={(e) => updateField("locality", sanitizeCustomerLocality(e.target.value))} placeholder="Colony, sector, mohalla or village" required />
              {fieldErrors.locality && <p id="locality-error" className="mp-error" role="alert">{fieldErrors.locality}</p>}
            </div>

            {error && <p className="mp-error" role="alert">{error}</p>}
            <button className="mp-primary-button" disabled={busy}>
              {busy ? "Creating account..." : "Create account"}
            </button>
            <p className="mp-privacy">Your verified number keeps your account secure.</p>
          </form>
        )}

        {step === "complete" && (
          <div className="mp-form mp-success">
            <div className="mp-success-icon">✓</div>
            <h2>You&apos;re all set!</h2>
            <p className="mp-intro">Welcome to Mann ki Pasand. Happy shopping!</p>
            <a className="mp-primary-button mp-button-link" href={continueHref}>
              <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    className="h-5 w-5"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M5 8h14l1 12H4L5 8Z" />
    <path d="M9 9V6a3 3 0 0 1 6 0v3" />
  </svg>

  <span>Continue shopping </span>
  <span aria-hidden="true" >&gt;</span></a>
          </div>
        )}
      </section>
    </main>
  );
}