"use client";

import Image from "next/image";
import Link from "next/link";
import { ShoppingCart, ExternalLink, Check } from "lucide-react";
import { useState } from "react";
import { addToCart } from "@/lib/marketplace/actions";

export interface GenerativeProduct {
  id: string;
  name: string;
  price: string | number;
  image?: string;
  category?: string;
  description?: string;
}

interface ProductCardGridProps {
  products: GenerativeProduct[];
}

export function ProductCardGrid({ products }: ProductCardGridProps) {
  const [addedMap, setAddedMap] = useState<Record<string, boolean>>({});
  const [loadingMap, setLoadingMap] = useState<Record<string, boolean>>({});

  const handleAdd = async (productId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setLoadingMap((prev) => ({ ...prev, [productId]: true }));
    try {
      const res = await addToCart(productId, 1);
      if (res.success) {
        setAddedMap((prev) => ({ ...prev, [productId]: true }));
        setTimeout(() => {
          setAddedMap((prev) => ({ ...prev, [productId]: false }));
        }, 2500);
      }
    } catch (err) {
      console.error("Failed to add product to cart:", err);
    } finally {
      setLoadingMap((prev) => ({ ...prev, [productId]: false }));
    }
  };

  if (!products || products.length === 0) return null;

  return (
    <div className="my-3 w-full max-w-xl">
      <div className="flex items-center justify-between mb-2 px-1">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <span>🛍️</span> Recommended Products ({products.length})
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {products.map((p) => {
          const isAdded = addedMap[p.id];
          const isLoading = loadingMap[p.id];
          const formattedPrice =
            typeof p.price === "number"
              ? `₹${p.price.toLocaleString()}`
              : p.price.startsWith("₹") || p.price.startsWith("$")
              ? p.price
              : `₹${parseFloat(p.price || "0").toLocaleString()}`;

          return (
            <div
              key={p.id}
              className="group rounded-2xl border border-border/80 bg-card p-3 shadow-sm hover:shadow-md hover:border-indigo-400/50 dark:hover:border-indigo-500/50 transition-all flex flex-col justify-between"
            >
              <div className="flex gap-3">
                {/* Product Thumbnail */}
                <div className="relative h-16 w-16 rounded-xl overflow-hidden bg-muted flex-shrink-0">
                  {p.image ? (
                    <Image
                      src={p.image}
                      alt={p.name}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-400">
                      📦
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  {p.category && (
                    <span className="text-[10px] font-medium text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                      {p.category}
                    </span>
                  )}
                  <h4 className="text-xs font-bold text-foreground truncate leading-snug">
                    {p.name}
                  </h4>
                  <p className="text-sm font-black text-foreground mt-0.5">
                    {formattedPrice}
                  </p>
                </div>
              </div>

              {/* Actions row */}
              <div className="mt-3 pt-2 border-t border-border/40 flex items-center gap-2">
                <Link
                  href={`/dashboard/marketplace/${p.id}`}
                  className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-muted hover:bg-muted/80 text-[11px] font-semibold text-foreground transition-colors"
                >
                  <span>View</span>
                  <ExternalLink className="h-3 w-3" />
                </Link>
                <button
                  onClick={(e) => handleAdd(p.id, e)}
                  disabled={isLoading}
                  className={`flex items-center justify-center gap-1 py-1.5 px-3 rounded-lg text-[11px] font-semibold transition-all ${
                    isAdded
                      ? "bg-green-600 text-white"
                      : "bg-indigo-600 hover:bg-indigo-700 text-white active:scale-95"
                  }`}
                >
                  {isAdded ? (
                    <>
                      <Check className="h-3 w-3" />
                      <span>Added</span>
                    </>
                  ) : (
                    <>
                      <ShoppingCart className="h-3 w-3" />
                      <span>{isLoading ? "..." : "Add"}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
