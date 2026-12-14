"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

export default function SignedInPanel({
  name,
  mobile,
}: {
  name: string;
  mobile: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function logOut() {
    setBusy(true);
    setError("");
    const { error: signOutError } = await createSupabaseBrowserClient().auth.signOut();
    if (signOutError) {
      setError("Could not log you out. Please try again.");
      setBusy(false);
      return;
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <main className="min-h-screen bg-[#fffdf9] px-4 py-10 text-[#30251f]">
      <section className="mx-auto max-w-md border border-[#eee3da] bg-white p-6 text-center">
        <h1 className="font-serif text-3xl text-[#6e263c]">My account</h1>
        <p className="mt-4 font-medium">{name}</p>
        <p className="text-sm text-gray-600">+91 {mobile}</p>

        <Link href="/" className="mt-6 block bg-[#6e263c] px-5 py-3 text-sm font-semibold text-white">
          Continue shopping
        </Link>
        <button
          type="button"
          onClick={logOut}
          disabled={busy}
          className="mt-3 w-full border border-[#6e263c] px-5 py-3 text-sm font-semibold text-[#6e263c] disabled:opacity-60"
        >
          {busy ? "Logging out..." : "Log out"}
        </button>
        {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      </section>
    </main>
  );
}