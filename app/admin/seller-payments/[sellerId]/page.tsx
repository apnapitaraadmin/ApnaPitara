import SellerPaymentDetails from "./seller-payment-details";

export const instant = false;

export default async function SellerPaymentDetailsPage({
  params,
}: {
  params: Promise<{ sellerId: string }>;
}) {
  const { sellerId } = await params;
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
      <SellerPaymentDetails sellerId={sellerId} />
    </main>
  );
}
