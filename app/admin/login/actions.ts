"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type LoginState = {
  error?: string;
};

function getLoginErrorMessage(code: string | undefined) {
  switch (code) {
    case "invalid_credentials":
    case "user_not_found":
      return "Supabase Auth could not sign in with those details. Create the admin account in Supabase Authentication, confirm its email, and try again.";
    case "email_not_confirmed":
      return "Confirm this account's email in Supabase Authentication before signing in.";
    case "over_request_rate_limit":
    case "too_many_requests":
      return "Too many sign-in attempts. Wait a few minutes, then try again.";
    default:
      return "Supabase Auth could not complete sign-in. Check the account in Supabase Authentication and try again.";
  }
}

export async function login(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = formData.get("email");
  const password = formData.get("password");
  const normalizedEmail = typeof email === "string" ? email.trim() : "";

  if (
    typeof email !== "string" ||
    normalizedEmail.length > 100 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) ||
    typeof password !== "string" ||
    password.length === 0
  ) {
    return { error: "Enter a valid email address and password." };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: normalizedEmail.toLowerCase(),
    password,
  });

  if (error) {
    console.error("Admin sign-in failed.", {
      code: error.code,
      status: error.status,
    });
    return { error: getLoginErrorMessage(error.code) };
  }

  if (data.user.app_metadata.role !== "admin") {
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) {
      console.error("Could not clear a non-admin Supabase session.", signOutError);
    }
    return { error: "This account is not authorized for the admin panel." };
  }

  redirect("/admin/sellers");
}

export async function logout(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut();

  if (error) {
    console.error("Admin sign-out failed.", error);
    throw new Error("Could not sign out. Please try again.");
  }

  redirect("/admin/login");
}
