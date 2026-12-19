import Link from "next/link";

const sections = [
  { href: "/admin/sellers", label: "Seller Management", id: "sellers" },
  { href: "/admin/products", label: "Product Management", id: "products" },
  { href: "/admin/orders", label: "Order Management", id: "orders" },
  { href: "/admin/customers", label: "Customer Management", id: "customers" },
  { href: "/admin/seller-payments", label: "Seller Payments", id: "seller-payments" },
  { href: "/admin/shipping", label: "Shipping & Delivery", id: "shipping" },
  { href: "/admin/returns", label: "Returns", id: "returns" },
  { href: "/admin/refunds", label: "Refunds", id: "refunds" },
] as const;

type AdminSection = (typeof sections)[number]["id"];

export default function AdminNavigation({ active }: { active: AdminSection }) {
  return (
    <aside className="w-full shrink-0 border-b border-[#eee3da] bg-[#fbf6f0] md:min-h-[calc(100vh-73px)] md:w-60 md:border-b-0 md:border-r">
      <nav aria-label="Admin navigation" className="md:sticky md:top-0 md:py-4">
        <div className="flex gap-2 overflow-x-auto px-4 md:flex-col md:gap-1 md:px-3">
        {sections.map((section) => (
          <Link
            key={section.id}
            href={section.href}
            aria-current={section.id === active ? "page" : undefined}
            className={`whitespace-nowrap px-3 py-3 text-sm font-medium text-[#6e263c] md:rounded-sm ${
              section.id === active
                ? "border-b-2 border-[#6e263c] bg-white md:border-b-0 md:border-l-4 md:bg-white"
                : "md:hover:bg-white/70"
            }`}
          >
            {section.label}
          </Link>
        ))}
        </div>
      </nav>
    </aside>
  );
}
