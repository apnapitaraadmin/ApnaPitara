import SellerPaymentManagement from "./seller-payment-management";

export const instant = false;

export default function SellerPaymentsPage() {
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
      <SellerPaymentManagement />
    </main>
  );
}
