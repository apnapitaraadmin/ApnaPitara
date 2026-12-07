import { Suspense } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/supabase/admin";
import { logout } from "../login/actions";
import AdminNavigation from "../admin-navigation";

export const instant = false;

async function ProtectedSellerManagementLayout({
  children,
}: {
  children: ReactNode;
}) {
  await connection();
  const user = await requireAdmin();

  return (
    <div className="min-h-screen bg-[#fffdf9] text-[#30251f]">
      <header className="border-b border-[#eee3da] bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/admin/sellers" className="font-serif text-xl text-[#6e263c]">
            Apna Pitara{" "}
            <span className="font-sans text-sm text-[#8b4654]">Admin</span>
          </Link>
          <div className="flex items-center gap-4">
            <span className="hidden text-sm text-gray-600 sm:inline">
              {user.email}
            </span>
            <form action={logout}>
              <button
                type="submit"
                className="border border-[#e5d8cf] px-4 py-2 text-xs font-semibold tracking-widest text-[#6e263c] transition-colors hover:bg-[#f9f4ef]"
              >
                SIGN OUT
              </button>
            </form>
          </div>
        </div>
      </header>
      <div className="flex flex-col md:flex-row">
        <AdminNavigation active="sellers" />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}

export default function SellerManagementLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-[50vh] items-center justify-center bg-[#fffdf9] px-4 text-sm text-gray-600">
          Loading admin area…
        </main>
      }
    >
      <ProtectedSellerManagementLayout>{children}</ProtectedSellerManagementLayout>
    </Suspense>
  );
}
