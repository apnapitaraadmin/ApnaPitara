"use client";

import { useActionState, useState } from "react";
import { login, type LoginState } from "./actions";

const initialState: LoginState = {};

export default function LoginForm() {
  const [state, formAction, isPending] = useActionState(login, initialState);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={formAction} className="mt-7 space-y-5">
      <label className="block text-sm font-medium text-[#30251f]">
        Email address <span aria-hidden="true" className="text-red-600">*</span>
        <input
          required
          type="email"
          name="email"
          autoComplete="username"
          maxLength={100}
          aria-label="Email address"
          className="mt-1 w-full border border-[#e5d8cf] px-3 py-3 outline-none focus:border-[#6e263c]"
        />
      </label>
      <div>
        <label htmlFor="admin-password" className="block text-sm font-medium text-[#30251f]">
          Password <span aria-hidden="true" className="text-red-600">*</span>
        </label>
        <div className="relative mt-1">
          <input
            required
            id="admin-password"
            type={showPassword ? "text" : "password"}
            name="password"
            autoComplete="current-password"
            className="w-full border border-[#e5d8cf] px-3 py-3 pr-12 outline-none focus:border-[#6e263c]"
          />
          <button
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-[#6e263c] hover:text-[#531b2d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6e263c]"
          >
            {showPassword ? (
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8">
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.9 5.2A10.8 10.8 0 0112 5c5.2 0 8.5 4.5 9.5 6-.4.6-1.3 1.8-2.7 2.9M6.2 6.2C3.9 7.5 2.7 9.4 2.5 11c.5.8 3.8 6 9.5 6 1 0 2-.2 2.8-.5" />
              </svg>
            ) : (
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" className="h-5 w-5" stroke="currentColor" strokeWidth="1.8">
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" />
                <circle cx="12" cy="12" r="2.5" />
              </svg>
            )}
          </button>
        </div>
      </div>
      {state.error && (
        <p role="alert" className="border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={isPending}
        className="w-full bg-[#6e263c] px-5 py-3 text-xs font-semibold tracking-widest text-white transition-colors hover:bg-[#531b2d] disabled:cursor-wait disabled:opacity-60"
      >
        {isPending ? "SIGNING IN…" : "SIGN IN"}
      </button>
    </form>
  );
}
