"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { removeFromWishlist } from "@/lib/marketplace/wishlist-actions";
import { addToCart } from "@/lib/marketplace/actions";
import { Button } from "@/components/ui/button";
import { Heart, ShoppingCart, Loader2 } from "lucide-react";

interface WishlistItemProps {
  item: {
    id: string;
    productId: string;
    product: {
      id: string;
      name: string;
      price: string;
      image: string;
      stock: number;
      category: string;
    };
  };
}

export function WishlistItem({ item }: WishlistItemProps) {
  const [isRemoving, setIsRemoving] = useState(false);
  const [isAddingToCart, setIsAddingToCart] = useState(false);

  const handleRemove = async () => {
    setIsRemoving(true);
    await removeFromWishlist(item.productId);
  };

  const handleAddToCart = async () => {
    setIsAddingToCart(true);
    await addToCart(item.productId, 1);
    setIsAddingToCart(false);
  };

  if (isRemoving) return null;

  return (
    <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 overflow-hidden hover:shadow-md hover:border-gray-300 dark:hover:border-gray-700 transition-all duration-200">
      <Link href={`/dashboard/marketplace/products/${item.product.id}`}>
        <div className="relative h-48 bg-gray-100 dark:bg-gray-800">
          <Image src={item.product.image} alt={item.product.name} fill className="object-cover" />
        </div>
      </Link>

      <div className="p-4 space-y-3">
        <div>
          <div className="mb-1.5">
            <span className="text-xs font-medium text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/10 px-2 py-0.5 rounded-full">
              {item.product.category}
            </span>
          </div>
          <Link href={`/dashboard/marketplace/products/${item.product.id}`}>
            <h3 className="font-semibold text-gray-900 dark:text-gray-100 hover:text-indigo-600 dark:hover:text-indigo-400 line-clamp-2 transition-colors">
              {item.product.name}
            </h3>
          </Link>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xl font-bold text-gray-900 dark:text-gray-100">
            ₹{parseFloat(item.product.price).toLocaleString()}
          </span>
          {item.product.stock > 0 ? (
            <span className="text-sm text-green-600 dark:text-green-400">In Stock</span>
          ) : (
            <span className="text-sm text-red-500 dark:text-red-400">Out of Stock</span>
          )}
        </div>

        <div className="flex gap-2">
          <Button
            onClick={handleAddToCart}
            disabled={isAddingToCart || item.product.stock === 0}
            className="flex-1 bg-indigo-500 hover:bg-indigo-600 text-white disabled:opacity-50"
          >
            {isAddingToCart ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <><ShoppingCart className="h-4 w-4 mr-2" />Add to Cart</>
            )}
          </Button>
          <Button
            onClick={handleRemove}
            variant="outline"
            className="border-gray-200 dark:border-gray-700 text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 hover:border-red-200 dark:hover:border-red-800"
          >
            <Heart className="h-4 w-4 fill-current" />
          </Button>
        </div>
      </div>
    </div>
  );
}
