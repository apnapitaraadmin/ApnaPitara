import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import CustomerAuthIntegration from "./customer-auth-integration";
import SignedInPanel from "./signed-in-panel";

type AccountLoginPageProps = {
  searchParams: Promise<{ next?: string | string[] }>;
};

function safeNextPath(value: string | string[] | undefined) {
  const path = Array.isArray(value) ? value[0] : value;
  if (!path || !path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\")) {
    return "/";
  }

  const url = new URL(path, "https://apna-pitara.invalid");
  return url.origin === "https://apna-pitara.invalid"
    ? `${url.pathname}${url.search}${url.hash}`
    : "/";
}

export default function AccountLoginPage({ searchParams }: AccountLoginPageProps) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#fffdf9] px-4 py-10 text-[#30251f]">
          <p className="mx-auto max-w-xl text-sm text-gray-600" role="status">
            Loading account…
          </p>
        </main>
      }
    >
      <AccountLoginContent searchParams={searchParams} />
    </Suspense>
  );
}

async function AccountLoginContent({ searchParams }: AccountLoginPageProps) {
  const { next } = await searchParams;

  const nextPath = safeNextPath(next);
  const customer = await getSignedInCustomer();

  if (customer) {
    // Sent here from another page (for example checkout): go straight back.
    if (nextPath !== "/" && !nextPath.startsWith("/account/login")) {
      redirect(nextPath);
    }
    return <SignedInPanel name={customer.full_name} mobile={customer.mobile_number} />;
  }

  return <CustomerAuthIntegration nextPath={nextPath} />;
}

async function getSignedInCustomer() {
  // The login check compares token expiry with the current time, so it must
  // run for a real request and never during prerendering.
  await connection();

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;

  const { data: customer } = await supabase
    .from("customers")
    .select("full_name, mobile_number")
    .eq("auth_user_id", data.user.id)
    .maybeSingle();
  return customer;
}