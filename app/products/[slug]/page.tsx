import { Suspense } from "react";
import ProductDetails from "./product-details";

async function ProductPageContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  return <ProductDetails slug={slug} />;
}

export default function ProductPage({
  params,
}: PageProps<"/products/[slug]">) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#fffdf9] px-4 py-12 text-[#30251f]">
          <p className="mx-auto max-w-5xl text-sm text-gray-600" role="status">
            Loading product details…
          </p>
        </main>
      }
    >
      <ProductPageContent params={params} />
    </Suspense>
  );
}
