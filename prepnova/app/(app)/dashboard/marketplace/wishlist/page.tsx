import { Suspense } from "react";
import { connection } from "next/server";
import { getWishlist } from "@/lib/marketplace/wishlist-actions";
import { WishlistItem } from "@/components/marketplace/WishlistItem";
import { Heart, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

async function WishlistContent() {
  await connection();
  const wishlist = await getWishlist();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">My Wishlist</h1>
        <p className="text-gray-600 dark:text-gray-400 mt-1">
          {wishlist.length} {wishlist.length === 1 ? "item" : "items"} saved
        </p>
      </div>

      {wishlist.length === 0 ? (
        <div className="text-center py-12 bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800">
          <Heart className="h-16 w-16 mx-auto text-gray-400 mb-4" />
          <h3 className="text-lg font-semibold text-gray-900 dark:text-gray-100 mb-2">
            Your wishlist is empty
          </h3>
          <p className="text-gray-600 dark:text-gray-400 mb-6">
            Save products you love to buy them later
          </p>
          <Link href="/dashboard/marketplace">
            <Button className="bg-indigo-500 hover:bg-indigo-600 text-white">
              <ShoppingBag className="h-5 w-5 mr-2" />
              Browse Products
            </Button>
          </Link>
        </div>
      ) : (
        <div className="grid gap-6 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {wishlist.map((item) => (
            <WishlistItem key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function WishlistPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 animate-pulse">
          <div className="h-9 w-40 rounded-xl bg-gray-200 dark:bg-gray-800" />
          <div className="h-48 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700" />
        </div>
      }
    >
      <WishlistContent />
    </Suspense>
  );
}
