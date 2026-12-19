import SellerPaymentTransaction from "./seller-payment-transaction";

export const instant = false;

export default async function SellerPaymentTransactionPage({
  params,
}: {
  params: Promise<{ paymentId: string }>;
}) {
  const { paymentId } = await params;
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
      <SellerPaymentTransaction paymentId={paymentId} />
    </main>
  );
}
