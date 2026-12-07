import CustomerDetails from "../customer-details";

export const instant = false;

export default async function CustomerDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
      <CustomerDetails customerId={id} />
    </main>
  );
}
