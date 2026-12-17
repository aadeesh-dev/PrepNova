"use server";

import { db } from "@/lib/db";
import { wishlistItems } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";

// Add product to wishlist
export async function addToWishlist(productId: string) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Not authenticated" };
    }

    // Check if already in wishlist
    const existing = await db.query.wishlistItems.findFirst({
      where: and(
        eq(wishlistItems.userId, session.user.id),
        eq(wishlistItems.productId, productId)
      ),
    });

    if (existing) {
      return { success: false, error: "Already in wishlist" };
    }

    await db.insert(wishlistItems).values({
      userId: session.user.id,
      productId,
    });

    revalidatePath("/dashboard/marketplace");
    revalidatePath("/dashboard/marketplace/wishlist");
    return { success: true };
  } catch (error) {
    console.error("Error adding to wishlist:", error);
    return { success: false, error: "Failed to add to wishlist" };
  }
}

// Remove product from wishlist
export async function removeFromWishlist(productId: string) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Not authenticated" };
    }

    await db
      .delete(wishlistItems)
      .where(
        and(
          eq(wishlistItems.userId, session.user.id),
          eq(wishlistItems.productId, productId)
        )
      );

    revalidatePath("/dashboard/marketplace");
    revalidatePath("/dashboard/marketplace/wishlist");
    return { success: true };
  } catch (error) {
    console.error("Error removing from wishlist:", error);
    return { success: false, error: "Failed to remove from wishlist" };
  }
}

// Get user's wishlist
export async function getWishlist() {
  try {
    const session = await auth();
    if (!session?.user?.id) return [];

    const wishlist = await db.query.wishlistItems.findMany({
      where: eq(wishlistItems.userId, session.user.id),
      with: {
        product: {
          with: {
            seller: true,
          },
        },
      },
    });

    return wishlist;
  } catch (error) {
    console.error("Error fetching wishlist:", error);
    return [];
  }
}

// Check if product is in wishlist
export async function isInWishlist(productId: string) {
  try {
    const session = await auth();
    if (!session?.user?.id) return false;

    const item = await db.query.wishlistItems.findFirst({
      where: and(
        eq(wishlistItems.userId, session.user.id),
        eq(wishlistItems.productId, productId)
      ),
    });

    return !!item;
  } catch (error) {
    console.error("Error checking wishlist:", error);
    return false;
  }
}

// Get wishlist product IDs for current user
export async function getWishlistProductIds() {
  try {
    const session = await auth();
    if (!session?.user?.id) return [];

    const wishlist = await db.query.wishlistItems.findMany({
      where: eq(wishlistItems.userId, session.user.id),
    });

    return wishlist.map((item) => item.productId);
  } catch (error) {
    console.error("Error fetching wishlist IDs:", error);
    return [];
  }
}
