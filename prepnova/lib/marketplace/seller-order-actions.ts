"use server";

import { db } from "@/lib/db";
import { orders, users, orderItems, products } from "@/lib/db/schema";
import { eq, exists, and } from "drizzle-orm";
import { auth } from "@/auth";
import type { SellerOrder, OrderWithDetails, ApiResponse } from "@/lib/types";
import { ORDER_STATUSES } from "@/lib/constants";
import { UnauthorizedError, NotFoundError, ValidationError } from "@/lib/errors";
import { toPaise, fromPaise } from "@/lib/currency";

/**
 * Gets orders for a specific seller (orders containing their products).
 * Admins see all orders, sellers see only orders containing their products.
 * 
 * @returns Array of seller orders with calculated totals
 * 
 * @example
 * ```ts
 * const orders = await getSellerOrders();
 * console.log(`Found ${orders.length} orders`);
 * ```
 */
export async function getSellerOrders(): Promise<SellerOrder[]> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return [];
    }

    const userId = session.user.id;

    // Check if user is admin
    const currentUser = await db.query.users.findFirst({
      where: eq(users.id, userId),
    });

    const isAdmin = currentUser?.role === "admin";

    // If admin, return all orders with all products
    if (isAdmin) {
      const allOrders = await db.query.orders.findMany({
        orderBy: (orders, { desc }) => [desc(orders.createdAt)],
        with: {
          user: true,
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

      return allOrders.map((order): SellerOrder => ({
        ...order,
        // Issue B: integer paise math prevents IEEE 754 float drift in order totals
        sellerTotal: parseFloat(
          fromPaise(order.orderItems.reduce(
            (sum, item) => sum + toPaise(item.price) * item.quantity,
            0
          ))
        ),
        isAdminView: true,
      }));
    }

    // For sellers, fetch only orders containing their products
    const filteredOrders = await db.query.orders.findMany({
      orderBy: (orders, { desc }) => [desc(orders.createdAt)],
      where: (orders) =>
        exists(
          db
            .select()
            .from(orderItems)
            .innerJoin(products, eq(orderItems.productId, products.id))
            .where(
              and(
                eq(orderItems.orderId, orders.id),
                eq(products.sellerId, userId)
              )
            )
        ),
      with: {
        user: true,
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

    // For sellers, filter to show only orders containing their products
    const sellerOrders = filteredOrders
      .map((order): SellerOrder | null => {
        // Filter items to only include seller's products
        const sellerItems = order.orderItems.filter(
          (item) => item.product?.seller?.id === userId
        );

        if (sellerItems.length === 0) return null;

        // Issue B: integer paise math prevents IEEE 754 float drift
        const sellerTotal = parseFloat(
          fromPaise(sellerItems.reduce(
            (sum, item) => sum + toPaise(item.price) * item.quantity,
            0
          ))
        );

        return {
          ...order,
          orderItems: sellerItems,
          sellerTotal,
          isAdminView: false,
        };
      })
      .filter((order): order is SellerOrder => order !== null);

    return sellerOrders;
  } catch (error) {
    console.error("Error fetching seller orders:", error);
    return [];
  }
}

/**
 * Gets all orders (admin only).
 * 
 * This function is STRICTLY for admin use only — it returns ALL orders with
 * full PII (shipping addresses, names, etc.).
 * Sellers must use {@link getSellerOrders} which scopes results to their products.
 * 
 * @throws {UnauthorizedError} If the caller is not authenticated or is not an admin
 * @returns Array of all orders with user and product details
 * 
 * @example
 * ```ts
 * const allOrders = await getAllOrders();
 * ```
 */
export async function getAllOrders(): Promise<OrderWithDetails[]> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      throw new UnauthorizedError("Not authenticated");
    }

    // RBAC: Retrieve caller role from the database, not from the session token.
    // Session tokens are not revalidated on role changes, so trusting them for
    // privilege checks would allow a downgraded user to keep admin access until
    // their session expires.
    const currentUser = await db.query.users.findFirst({
      where: eq(users.id, session.user.id),
      columns: { id: true, role: true },
    });

    if (currentUser?.role !== "admin") {
      // Explicitly throw instead of returning [] so call-sites can distinguish
      // between "no orders exist" (empty array) and "access denied" (error).
      throw new UnauthorizedError(
        "Access denied: getAllOrders is restricted to admin users. " +
        "Sellers should call getSellerOrders() instead."
      );
    }

    const allOrders = await db.query.orders.findMany({
      orderBy: (orders, { desc }) => [desc(orders.createdAt)],
      with: {
        user: true,
        orderItems: {
          with: {
            product: true,
          },
        },
      },
    });

    return allOrders;
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      // Re-throw authorization errors so callers can handle them appropriately
      throw error;
    }
    console.error("Error fetching all orders:", error);
    return [];
  }
}

/**
 * Updates the status of an order.
 * Only sellers who own products in the order can update its status.
 * 
 * @param orderId - The ID of the order to update
 * @param newStatus - The new status to set
 * @returns API response indicating success or failure
 * 
 * @throws {UnauthorizedError} If user is not authenticated
 * @throws {ValidationError} If status is invalid
 * @throws {NotFoundError} If order is not found
 * 
 * @example
 * ```ts
 * const result = await updateOrderStatus('order-123', 'shipped');
 * if (result.success) {
 *   console.log('Order updated successfully');
 * }
 * ```
 */
export async function updateOrderStatus(
  orderId: string,
  newStatus: string
): Promise<ApiResponse<void>> {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      throw new UnauthorizedError("Not authenticated");
    }

    // Validate status
    if (!ORDER_STATUSES.includes(newStatus as typeof ORDER_STATUSES[number])) {
      throw new ValidationError("Invalid status", {
        validStatuses: ORDER_STATUSES,
        provided: newStatus,
      });
    }

    // Get the order with its items to verify seller owns products
    const order = await db.query.orders.findFirst({
      where: eq(orders.id, orderId),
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

    if (!order) {
      throw new NotFoundError("Order not found");
    }

    // Issue 7: Multi-seller order status corruption fix.
    // Checking "seller owns at least one item" is necessary but not sufficient:
    // it lets any seller in the order mark the ENTIRE order as shipped/delivered
    // for every other seller too. Only admins can change the whole-order status.
    const currentUser = await db.query.users.findFirst({
      where: eq(users.id, session.user!.id),
    });

    if (currentUser?.role !== "admin") {
      // Sellers can view orders containing their products (getSellerOrders),
      // but cannot mutate the global order status. Changing status must go
      // through an admin or a dedicated per-item fulfilment flow.
      throw new UnauthorizedError("Only admins can update the global order status");
    }

    // Update order status (admin-only path)
    await db.update(orders).set({ status: newStatus }).where(eq(orders.id, orderId));

    return { success: true, data: undefined };
  } catch (error) {
    console.error("Error updating order status:", error);
    
    if (error instanceof UnauthorizedError || 
        error instanceof NotFoundError || 
        error instanceof ValidationError) {
      return { success: false, error: error.message, code: error.code };
    }
    
    return { success: false, error: "Failed to update status" };
  }
}
