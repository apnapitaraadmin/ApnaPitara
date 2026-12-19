import RefundManagement from "./refund-management";

export const instant = false;

export default function RefundsPage() {
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
      <RefundManagement />
    </main>
  );
}
