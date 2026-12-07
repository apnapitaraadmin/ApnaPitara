export default function ShipmentDetails({ shipmentId }: { shipmentId: string }) {
  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="font-serif text-3xl text-[#6e263c]">Shipment {shipmentId}</h1>
      <p className="mt-2 text-sm text-gray-600">Shipment details will be available here once the shipping module is connected to the live order and courier data.</p>
    </main>
  );
}
