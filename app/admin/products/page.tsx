import ProductManagement from "./product-management";

export const instant = false;

export default function ProductManagementPage() {
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
      <ProductManagement />
    </main>
  );
}
