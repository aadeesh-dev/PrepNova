"use server";

import { db } from "@/lib/db";
import { products, cartItems, orders, orderItems } from "@/lib/db/schema";
import { eq, and, desc, sql, ilike, or, inArray } from "drizzle-orm";
import { auth } from "@/auth";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { toPaise, fromPaise } from "@/lib/currency";

// Get all active products
export async function getProducts() {

  try {
    const allProducts = await db.query.products.findMany({
      where: eq(products.isActive, true),
      orderBy: [desc(products.createdAt)],
    });
    return allProducts;
  } catch (error) {
    console.error("Error fetching products:", error);
    return [];
  }
}

// Get single product by ID
export async function getProduct(productId: string) {
  try {
    const product = await db.query.products.findFirst({
      where: and(eq(products.id, productId), eq(products.isActive, true)), // Issue C: filter inactive
      with: {
        seller: {
          // Issue C: narrow to public-safe columns — never send password/credits/themePreference
          // to the RSC payload / client component
          columns: { id: true, name: true, email: true, image: true },
        },
      },
    });
    return product ?? null;
  } catch (error) {
    console.error("Error fetching product:", error);
    return null;
  }
}

// Get user's cart
export async function getCart() {
  try {
    const session = await auth();
    if (!session?.user?.id) return [];

    const cart = await db.query.cartItems.findMany({
      where: eq(cartItems.userId, session.user.id),
      with: {
        product: true,
      },
    });
    return cart;
  } catch (error) {
    console.error("Error fetching cart:", error);
    return [];
  }
}

// Issue D: Zod schema for addToCart — prevents negative/zero/huge quantity from bypassing UI validation.
// Server Actions compile to HTTP POST endpoints; any client can call them directly.
const addToCartSchema = z.object({
  productId: z.string().min(1, "Invalid product ID"),
  quantity: z
    .number()
    .int("Quantity must be an integer")
    .min(1, "Quantity must be at least 1")
    .max(100, "Maximum 100 items per product allowed"),
});

// Add item to cart
export async function addToCart(productId: string, quantity: number = 1) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      throw new Error("Not authenticated");
    }

    // Validate inputs — blocks negative/zero/excessive quantities
    const { productId: validProductId, quantity: validQuantity } = addToCartSchema.parse({
      productId,
      quantity,
    });

    // Check if item already in cart
    const existing = await db.query.cartItems.findFirst({
      where: and(
        eq(cartItems.userId, session.user.id),
        eq(cartItems.productId, validProductId)
      ),
    });

    if (existing) {
      // Update quantity
      await db
        .update(cartItems)
        .set({ quantity: existing.quantity + validQuantity })
        .where(eq(cartItems.id, existing.id));
    } else {
      // Add new item
      await db.insert(cartItems).values({
        userId: session.user.id,
        productId: validProductId,
        quantity: validQuantity,
      });
    }

    return { success: true };
  } catch (error) {
    console.error("Error adding to cart:", error);
    if (error instanceof z.ZodError) {
      return { success: false, error: error.issues[0].message };
    }
    return { success: false, error: "Failed to add to cart" };
  }
}

// Remove item from cart
export async function removeFromCart(cartItemId: string) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      throw new Error("Not authenticated");
    }

    await db
      .delete(cartItems)
      .where(
        and(
          eq(cartItems.id, cartItemId),
          eq(cartItems.userId, session.user.id)
        )
      );

    return { success: true };
  } catch (error) {
    console.error("Error removing from cart:", error);
    return { success: false, error: "Failed to remove from cart" };
  }
}

// Update cart item quantity
export async function updateCartQuantity(cartItemId: string, quantity: number) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      throw new Error("Not authenticated");
    }

    if (quantity <= 0) {
      return removeFromCart(cartItemId);
    }

    await db
      .update(cartItems)
      .set({ quantity })
      .where(
        and(
          eq(cartItems.id, cartItemId),
          eq(cartItems.userId, session.user.id)
        )
      );

    return { success: true };
  } catch (error) {
    console.error("Error updating cart:", error);
    return { success: false, error: "Failed to update cart" };
  }
}

// Create order with transaction and batch operations
export async function createOrder(shippingAddress: string) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      throw new Error("Not authenticated");
    }

    // Capture userId for use in transaction (TS null safety)
    const userId = session.user.id;

    // Input validation
    if (!shippingAddress || shippingAddress.trim().length === 0) {
      return { success: false, error: "Shipping address is required" };
    }

    if (shippingAddress.length > 500) {
      return { success: false, error: "Shipping address is too long" };
    }

    // Use database transaction for ACID guarantees
    const result = await db.transaction(async (tx) => {
      // 1. Fetch cart items with product details
      const cart = await tx.query.cartItems.findMany({
        where: eq(cartItems.userId, userId),
        with: {
          product: true,
        },
      });

      if (cart.length === 0) {
        throw new Error("Cart is empty");
      }

      // 2. Validate stock availability BEFORE creating order
      for (const item of cart) {
        if (!item.product) {
          throw new Error(`Product ${item.productId} not found`);
        }
        if (!item.product.isActive) {
          throw new Error(`Product "${item.product.name}" is no longer available`);
        }
        if (item.product.stock < item.quantity) {
          throw new Error(`Insufficient stock for "${item.product.name}". Available: ${item.product.stock}, Requested: ${item.quantity}`);
        }
      }

      // 3. Issue B: Calculate total using integer paise math to avoid IEEE 754 float drift.
      // parseFloat(price) * quantity can produce 30.899999999999996 for 10.30 × 3.
      // toPaise converts to integer cents first, then fromPaise formats back to 2dp string.
      const total = fromPaise(
        cart.reduce((sum, item) => sum + toPaise(item.product!.price) * item.quantity, 0)
      );

      const [order] = await tx
        .insert(orders)
        .values({
          userId: userId,
          total,  // already a 2dp decimal string from fromPaise()
          status: "pending",
          shippingAddress,
        })
        .returning();

      // 5. BATCH insert all order items (eliminates N+1 query)
      await tx.insert(orderItems).values(
        cart.map((item) => ({
          orderId: order.id,
          productId: item.productId,
          quantity: item.quantity,
          price: item.product!.price,
        }))
      );

      // 6. ⚡ Bolt: Bulk stock update — replaces N sequential round-trips with 2 queries
      //    SELECT FOR UPDATE acquires row-level locks + reads current stocks atomically.
      //    CASE WHEN UPDATE decrements all items in a single round-trip.
      //    Impact: N queries → 2 queries regardless of cart size.
      const productIds = cart.map(i => i.productId);
      const lockedRows = await tx
        .select({ id: products.id, stock: products.stock, name: products.name })
        .from(products)
        .where(inArray(products.id, productIds))
        .for('update'); // Prevents concurrent modifications until tx commits

      // Validate under lock — no concurrent update possible between SELECT and UPDATE
      const lockedMap = new Map(lockedRows.map(r => [r.id, r]));
      for (const item of cart) {
        const locked = lockedMap.get(item.productId);
        if (!locked || locked.stock < item.quantity) {
          throw new Error(
            `Stock validation failed for "${locked?.name ?? item.productId}". ` +
            `Available: ${locked?.stock ?? 0}, needed: ${item.quantity}.`
          );
        }
      }

      // Single bulk CASE WHEN UPDATE — one round-trip for all items
      const checkoutDecrements = cart.map(item =>
        sql`WHEN ${products.id} = ${item.productId} THEN ${products.stock} - ${item.quantity}`
      );
      await tx
        .update(products)
        .set({
          // ELSE is unreachable — all stocks validated above under lock
          stock: sql`CASE ${sql.join(checkoutDecrements, sql` `)} ELSE ${products.stock} END`,
        })
        .where(inArray(products.id, productIds));

      // 7. Clear cart
      await tx.delete(cartItems).where(eq(cartItems.userId, userId));

      return { orderId: order.id };
    });

    return { success: true, orderId: result.orderId };
  } catch (error) {
    console.error("Error creating order:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to create order",
    };
  }
}

// Bust the product listing cache after any stock-changing mutation (orders, admin edits)
export async function invalidateProductsAfterOrder() {
  // Next.js 16: revalidateTag requires a 2nd arg (profile name or CacheLifeConfig).
  // expire: 0 = immediately expire all cached entries for this tag.
  revalidateTag("products", { expire: 0 });
}

// Get user's orders
export async function getOrders() {
  try {
    const session = await auth();
    if (!session?.user?.id) return [];

    const userOrders = await db.query.orders.findMany({
      where: eq(orders.userId, session.user.id),
      orderBy: [desc(orders.createdAt)],
      with: {
        user: true,
        orderItems: {
          with: {
            product: true,
          },
        },
      },
    });

    return userOrders;
  } catch (error) {
    console.error("Error fetching orders:", error);
    return [];
  }
}

// Get single order
export async function getOrder(orderId: string) {
  try {
    const session = await auth();
    if (!session?.user?.id) return null;

    const order = await db.query.orders.findFirst({
      where: and(eq(orders.id, orderId), eq(orders.userId, session.user.id)),
      with: {
        orderItems: {
          with: {
            product: {
              with: {
                seller: true,
              },
            },
          },
        },
      },
    });

    return order;
  } catch (error) {
    console.error("Error fetching order:", error);
    return null;
  }
}

// Cancel order (within 8 hours)
export async function cancelOrder(orderId: string) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Not authenticated" };
    }

    // Get the order
    const order = await db.query.orders.findFirst({
      where: and(eq(orders.id, orderId), eq(orders.userId, session.user.id)),
    });

    if (!order) {
      return { success: false, error: "Order not found" };
    }

    // Check if already cancelled or delivered
    if (order.status === "cancelled") {
      return { success: false, error: "Order is already cancelled" };
    }

    if (order.status === "delivered") {
      return { success: false, error: "Cannot cancel delivered order" };
    }

    // Check if within 2 hours
    const orderTime = new Date(order.createdAt).getTime();
    const currentTime = new Date().getTime();
    const hoursSinceOrder = (currentTime - orderTime) / (1000 * 60 * 60);

    if (hoursSinceOrder > 2) {
      return { success: false, error: "Cancellation window expired (2 hours)" };
    }

    // Cancel the order and restore stock atomically
    await db.transaction(async (tx) => {
      // 1. Fetch order items inside the transaction (under lock)
      const orderWithItems = await tx.query.orders.findFirst({
        where: and(eq(orders.id, orderId), eq(orders.userId, session.user!.id!)),
        with: { orderItems: true },
      });

      if (!orderWithItems) return; // Already handled above

      // 2. Mark the order as cancelled
      await tx.update(orders).set({ status: "cancelled" }).where(eq(orders.id, orderId));

      // Issue 13: Restore stock for every cancelled item.
      // Use the same CASE WHEN bulk-update pattern as checkout to avoid N+1 queries.
      if (orderWithItems.orderItems.length > 0) {
        const productIds = orderWithItems.orderItems.map((i) => i.productId);
        const restoreDecrements = orderWithItems.orderItems.map(
          (item) =>
            sql`WHEN ${products.id} = ${item.productId} THEN ${products.stock} + ${item.quantity}`
        );
        await tx
          .update(products)
          .set({
            stock: sql`CASE ${sql.join(restoreDecrements, sql` `)} ELSE ${products.stock} END`,
          })
          .where(inArray(products.id, productIds));
      }
    });

    return { success: true };
  } catch (error) {
    console.error("Error cancelling order:", error);
    return { success: false, error: "Failed to cancel order" };
  }
}

// Reorder - create a new order with same items
export async function reorderOrder(orderId: string) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Not authenticated" };
    }

    // Get the original order
    const originalOrder = await db.query.orders.findFirst({
      where: and(eq(orders.id, orderId), eq(orders.userId, session.user.id)),
      with: {
        orderItems: {
          with: {
            product: true,
          },
        },
      },
    });

    if (!originalOrder) {
      return { success: false, error: "Order not found" };
    }

    const userId = session.user.id;

    // Use transaction for atomic operations
    const result = await db.transaction(async (tx) => {
      // Check if all products are still available (pre-check)
      for (const item of originalOrder.orderItems) {
        if (!item.product.isActive) {
          throw new Error(`Product "${item.product.name}" is no longer available`);
        }
        if (item.product.stock < item.quantity) {
          throw new Error(`Insufficient stock for "${item.product.name}"`);
        }
      }

      // Issue B: Calculate new total using integer paise math
      // Bug fix: was `newTotal.toString()` which stored raw float like "30.899999999999996".
      const newTotal = fromPaise(
        originalOrder.orderItems.reduce(
          (sum, item) => sum + toPaise(item.product.price) * item.quantity,
          0
        )
      );

      // Create new order
      const newOrderId = crypto.randomUUID();
      await tx.insert(orders).values({
        id: newOrderId,
        userId: userId,
        total: newTotal,  // already 2dp decimal string from fromPaise()
        status: "pending",
        shippingAddress: originalOrder.shippingAddress,
      });

      // BATCH INSERT order items (Performance Optimization)
      if (originalOrder.orderItems.length > 0) {
        await tx.insert(orderItems).values(
          originalOrder.orderItems.map((item) => ({
            orderId: newOrderId,
            productId: item.productId,
            quantity: item.quantity,
            price: item.product.price,
          }))
        );
      }

      // ⚡ Bolt: Same 2-query pattern as checkout — SELECT FOR UPDATE + CASE WHEN UPDATE
      const reorderProductIds = originalOrder.orderItems.map(i => i.productId);
      const lockedReorderRows = await tx
        .select({ id: products.id, stock: products.stock, name: products.name })
        .from(products)
        .where(inArray(products.id, reorderProductIds))
        .for('update');

      const lockedReorderMap = new Map(lockedReorderRows.map(r => [r.id, r]));
      for (const item of originalOrder.orderItems) {
        const locked = lockedReorderMap.get(item.productId);
        if (!locked || locked.stock < item.quantity) {
          throw new Error(
            `Stock validation failed for "${locked?.name ?? item.productId}". ` +
            `Available: ${locked?.stock ?? 0}, needed: ${item.quantity}.`
          );
        }
      }

      const reorderDecrements = originalOrder.orderItems.map(item =>
        sql`WHEN ${products.id} = ${item.productId} THEN ${products.stock} - ${item.quantity}`
      );
      await tx
        .update(products)
        .set({
          stock: sql`CASE ${sql.join(reorderDecrements, sql` `)} ELSE ${products.stock} END`,
        })
        .where(inArray(products.id, reorderProductIds));

      return { orderId: newOrderId };
    });

    return { success: true, orderId: result.orderId };
  } catch (error) {
    console.error("Error reordering:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Failed to create new order",
    };
  }
}

// Search products for chat integration
export async function searchProducts(query: string) {
  try {
    const searchTerm = query.toLowerCase();

    // Build search conditions
    const searchConditions = [];

    // 1. Check if product name contains search term
    searchConditions.push(ilike(products.name, `%${searchTerm}%`));

    // 2. Check if search term contains product name
    searchConditions.push(sql`${searchTerm} ILIKE '%' || ${products.name} || '%'`);

    // 3. Check individual words in name, description, or category
    const words = searchTerm.split(' ').filter((w) => w.length > 2);
    for (const word of words) {
      searchConditions.push(ilike(products.name, `%${word}%`));
      searchConditions.push(ilike(products.description, `%${word}%`));
      searchConditions.push(ilike(products.category, `%${word}%`));
    }

    const matchingProducts = await db.query.products.findMany({
      where: and(
        eq(products.isActive, true),
        or(...searchConditions)
      ),
      with: {
        seller: true,
      },
      limit: 5,
    });

    return matchingProducts;
  } catch (error) {
    console.error("Error searching products:", error);
    return [];
  }
}
