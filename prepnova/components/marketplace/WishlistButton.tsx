"use client";

import { useState, useTransition } from "react";
import { addToWishlist, removeFromWishlist } from "@/lib/marketplace/wishlist-actions";
import { Heart } from "lucide-react";

interface WishlistButtonProps {
  productId: string;
  initialIsInWishlist: boolean;
}

export function WishlistButton({ productId, initialIsInWishlist }: WishlistButtonProps) {
  const [isInWishlist, setIsInWishlist] = useState(initialIsInWishlist);
  const [isPending, startTransition] = useTransition();

  const handleToggle = () => {
    startTransition(async () => {
      if (isInWishlist) {
        const result = await removeFromWishlist(productId);
        if (result.success) {
          setIsInWishlist(false);
        }
      } else {
        const result = await addToWishlist(productId);
        if (result.success) {
          setIsInWishlist(true);
        }
      }
    });
  };

  return (
    <button
      onClick={handleToggle}
      disabled={isPending}
      className={`p-2 rounded-full transition-all ${
        isInWishlist
          ? "bg-red-100 dark:bg-red-900/30 text-red-600 hover:bg-red-200 dark:hover:bg-red-900/50"
          : "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600"
      } ${isPending ? "opacity-50 cursor-not-allowed" : ""}`}
      title={isInWishlist ? "Remove from wishlist" : "Add to wishlist"}
    >
      <Heart
        className={`h-5 w-5 ${isInWishlist ? "fill-current" : ""}`}
      />
    </button>
  );
}
