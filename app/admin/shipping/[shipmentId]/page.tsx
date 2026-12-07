import ShipmentDetails from "./shipment-details";

export default async function ShipmentPage({ params }: { params: Promise<{ shipmentId: string }> }) {
  const { shipmentId } = await params;
  return <ShipmentDetails shipmentId={shipmentId} />;
}
