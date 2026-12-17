import { getProducts, getCart } from "@/lib/marketplace/actions";
import { ProductCard } from "@/components/marketplace/ProductCard";
import { ShoppingBag, Search, Package, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Suspense } from "react";
import { connection } from "next/server";
import { ProductGridSkeleton } from "@/components/shared/skeletons/ProductGridSkeleton";

async function CartCountBadge() {
  const cart = await getCart();
  const count = cart.reduce((total, item) => total + (item.quantity || 1), 0);
  if (count === 0) return null;
  return (
    <span className="ml-2 bg-white/20 text-white rounded-full px-2 py-0.5 text-xs font-bold">
      {count}
    </span>
  );
}

async function MarketplaceContent({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; category?: string }>;
}) {
  await connection();
  const { search, category } = await searchParams;
  const allProducts = await getProducts();

  // Filter products based on search and category
  const filteredProducts = allProducts.filter((product) => {
    const matchesSearch = !search || 
      product.name.toLowerCase().includes(search.toLowerCase()) ||
      product.description.toLowerCase().includes(search.toLowerCase());
    
    const matchesCategory = !category || category === "all" || product.category === category;
    
    return matchesSearch && matchesCategory;
  });

  // Get unique categories
  const categories = Array.from(new Set(allProducts.map(p => p.category)));

  return (
    <div className="space-y-6">
      {/* Header Shell - Statically rendered & streamed from edge */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-gray-100 tracking-tight">Student Book &amp; Notes Exchange</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1 text-sm">
            Discover free &amp; affordable NCERT books, PYQ banks, handwritten notes, and study kits
          </p>
        </div>
        <div className="flex gap-2 sm:gap-3">
          <Link href="/dashboard/marketplace/orders" prefetch={true} className="flex-1 sm:flex-none">
            <Button variant="outline" className="w-full rounded-xl border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800">
              <Package className="h-4 w-4 mr-2" />
              <span className="hidden xs:inline sm:inline">My </span>Orders
            </Button>
          </Link>
          <Link href="/dashboard/marketplace/cart" prefetch={true} className="flex-1 sm:flex-none">
            <Button
              className="w-full rounded-xl text-white shadow-sm hover:opacity-95"
              style={{ background: "linear-gradient(to right, rgb(var(--accent-rgb)), rgb(var(--accent-lighter-rgb)))" }}
            >
              <ShoppingCart className="h-4 w-4 mr-2" />
              Cart
              <Suspense fallback={null}>
                <CartCountBadge />
              </Suspense>
            </Button>
          </Link>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-4 shadow-sm">
        <form method="GET" className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              type="text"
              name="search"
              defaultValue={search}
              placeholder="Search books, notes, PYQs..."
              className="w-full pl-10 pr-4 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50/70 dark:bg-gray-900/60 text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-500 focus:ring-2 focus:ring-[rgb(var(--accent-rgb))]/25 focus:border-[rgb(var(--accent-rgb))] focus:outline-none transition-colors"
            />
          </div>
          <div className="flex gap-2 sm:gap-3">
            <select
              name="category"
              defaultValue={category || "all"}
              className="flex-1 sm:flex-none px-4 py-2.5 text-sm border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50/70 dark:bg-gray-900/60 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-[rgb(var(--accent-rgb))]/25 focus:border-[rgb(var(--accent-rgb))] focus:outline-none transition-colors"
            >
              <option value="all">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="flex-1 sm:flex-none px-5 py-2.5 text-sm text-white rounded-xl font-semibold shadow-sm hover:opacity-95 active:scale-[0.99] transition-all"
              style={{ background: "linear-gradient(to right, rgb(var(--accent-rgb)), rgb(var(--accent-lighter-rgb)))" }}
            >
              Search
            </button>
          </div>
        </form>
      </div>

      {/* Products Grid */}
      {filteredProducts.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm">
          <ShoppingBag className="h-16 w-16 mx-auto text-gray-400 mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
            {search || category ? "No products found" : "No products available"}
          </h3>
          <p className="text-gray-600 dark:text-gray-400">
            {search || category ? "Try adjusting your search or filters" : "Check back later for new products"}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function MarketplacePage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; category?: string }>;
}) {
  return (
    <Suspense fallback={<ProductGridSkeleton />}>
      <MarketplaceContent searchParams={searchParams} />
    </Suspense>
  );
}
