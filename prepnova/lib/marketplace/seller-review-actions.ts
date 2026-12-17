"use server";

import { db } from "@/lib/db";
import { sellerReviews } from "@/lib/db/schema";
import { eq, desc, and, avg, count } from "drizzle-orm";
import { auth } from "@/auth";
import { revalidatePath } from "next/cache";
import { z } from "zod";

// Issue D: Zod schema for seller review inputs.
// addSellerReview() accepts bare (number, string) parameters with no validation,
// allowing rating=99 or empty comment strings when called directly as a Server Action.
const sellerReviewSchema = z.object({
  sellerId: z.string().min(1, "Invalid seller ID"),
  rating: z
    .number()
    .int("Rating must be an integer")
    .min(1, "Rating must be at least 1")
    .max(5, "Rating cannot exceed 5"),
  comment: z
    .string()
    .min(1, "Comment cannot be empty")
    .max(2000, "Comment must be under 2000 characters"),
});

// Get all reviews for a seller
export async function getSellerReviews(sellerId: string) {
  try {
    const reviews = await db.query.sellerReviews.findMany({
      where: eq(sellerReviews.sellerId, sellerId),
      orderBy: [desc(sellerReviews.createdAt)],
      with: {
        user: true,
      },
    });
    return reviews;
  } catch (error) {
    console.error("Error fetching seller reviews:", error);
    return [];
  }
}

// Get average rating for a seller using SQL aggregation
export async function getSellerRating(sellerId: string) {
  try {
    const [result] = await db
      .select({
        average: avg(sellerReviews.rating),
        count: count(),
      })
      .from(sellerReviews)
      .where(eq(sellerReviews.sellerId, sellerId));

    const totalCount = Number(result?.count ?? 0);
    if (totalCount === 0) {
      return { average: 0, count: 0 };
    }

    return {
      average: Number(result?.average ?? 0),
      count: totalCount,
    };
  } catch (error) {
    console.error("Error calculating seller rating:", error);
    return { average: 0, count: 0 };
  }
}

// Add a review for a seller
export async function addSellerReview(
  sellerId: string,
  rating: number,
  comment: string
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Not authenticated" };
    }

    // Issue D: Validate rating range and comment before any DB interaction
    const parsed = sellerReviewSchema.safeParse({ sellerId, rating, comment });
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0].message };
    }

    // Check if user already reviewed this seller
    const existingReview = await db.query.sellerReviews.findFirst({
      where: and(
        eq(sellerReviews.sellerId, parsed.data.sellerId),
        eq(sellerReviews.userId, session.user.id)
      ),
    });

    if (existingReview) {
      return { success: false, error: "You have already reviewed this seller" };
    }

    // Don't allow sellers to review themselves
    if (parsed.data.sellerId === session.user.id) {
      return { success: false, error: "You cannot review yourself" };
    }

    await db.insert(sellerReviews).values({
      sellerId: parsed.data.sellerId,
      userId: session.user.id,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
    });

    revalidatePath(`/dashboard/marketplace/seller/${parsed.data.sellerId}`);
    return { success: true };
  } catch (error) {
    console.error("Error adding seller review:", error);
    return { success: false, error: "Failed to add review" };
  }
}

// Delete a seller review
export async function deleteSellerReview(reviewId: string) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Not authenticated" };
    }

    // Get the review to check ownership
    const review = await db.query.sellerReviews.findFirst({
      where: eq(sellerReviews.id, reviewId),
    });

    if (!review) {
      return { success: false, error: "Review not found" };
    }

    // Only allow the review author to delete their review
    if (review.userId !== session.user.id) {
      return { success: false, error: "You can only delete your own reviews" };
    }

    await db.delete(sellerReviews).where(eq(sellerReviews.id, reviewId));
    revalidatePath(`/dashboard/marketplace/seller/${review.sellerId}`);
    return { success: true };
  } catch (error) {
    console.error("Error deleting seller review:", error);
    return { success: false, error: "Failed to delete review" };
  }
}
