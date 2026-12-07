import { Suspense } from "react";
import { connection } from "next/server";
import { getSellers } from "./actions";
import SellerManagement from "./seller-management";

export const instant = false;

async function SellerManagementContent() {
  await connection();
  const result = await getSellers({
    search: "",
    status: "All",
    page: 1,
    sort: "newest",
  });

  if (!result.ok) {
    throw new Error(result.error);
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
      <SellerManagement
        initialSellers={result.sellers}
        initialTotal={result.total}
      />
    </main>
  );
}

export default function SellerManagementPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-7xl px-4 py-8 text-sm text-gray-600 sm:px-6 sm:py-12">
          Loading sellers…
        </main>
      }
    >
      <SellerManagementContent />
    </Suspense>
  );
}
