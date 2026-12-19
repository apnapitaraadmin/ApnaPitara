import "server-only";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "./server";

export async function getAuthenticatedUser(): Promise<User | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();

  if (error) {
    if (error.name !== "AuthSessionMissingError") {
      console.error("Could not verify the current Supabase session.", {
        name: error.name,
        message: error.message,
      });
    }
    return null;
  }

  return data.user;
}

export async function requireAdmin(): Promise<User> {
  const user = await getAuthenticatedUser();

  if (!user) {
    redirect("/admin/login");
  }

  if (user.app_metadata.role !== "admin") {
    redirect("/");
  }

  return user;
}
