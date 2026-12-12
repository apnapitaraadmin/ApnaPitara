import { Suspense } from "react";
import CustomerAuthIntegration from "./customer-auth-integration";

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

  return <CustomerAuthIntegration nextPath={safeNextPath(next)} />;
}
