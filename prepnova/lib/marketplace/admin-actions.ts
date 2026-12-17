"use server";

import { db } from "@/lib/db";
import { products } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { z } from "zod";

// Issue D: Zod schemas for product mutations.
// Server Actions compile to HTTP POST endpoints — any authenticated user can call
// createProduct or updateProduct directly. Without server-side schema validation,
// inputs like stock=-9999 or price="0; DROP TABLE products" reach the DB unchecked.
const productSchema = z.object({
  name: z.string().min(1, "Name is required").max(200, "Name too long"),
  description: z.string().min(1, "Description is required").max(5000, "Description too long"),
  price: z
    .string()
    .regex(/^\d{1,8}(\.\d{1,2})?$/, "Price must be a valid positive decimal (e.g. 199.99)"),
  image: z.string().url("Image must be a valid URL").max(2000),
  category: z.string().min(1, "Category is required").max(100),
  stock: z.coerce
    .number()
    .int("Stock must be an integer")
    .min(0, "Stock cannot be negative")
    .max(100_000, "Stock value too large"),
  isActive: z
    .union([z.literal("true"), z.literal("false"), z.boolean()])
    .transform((v) => v === true || v === "true"),
});

// Admin/Seller: Create product — requires admin or seller role
export async function createProduct(formData: FormData) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Not authenticated" };
    }

    // Issue 3: Enforce role — UI gates alone are not sufficient.
    // Any authenticated user could call this server action directly without the role check.
    const { users } = await import("@/lib/db/schema");
    const currentUser = await db.query.users.findFirst({
      where: eq(users.id, session.user.id),
    });
    if (currentUser?.role !== "admin" && currentUser?.role !== "seller") {
      return { success: false, error: "Unauthorized: admin or seller role required" };
    }

    // Issue D: Validate inputs through Zod before writing to DB
    const parsed = productSchema.safeParse({
      name: formData.get("name"),
      description: formData.get("description"),
      price: formData.get("price"),
      image: formData.get("image"),
      category: formData.get("category"),
      stock: formData.get("stock"),
      isActive: formData.get("isActive"),
    });
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0].message };
    }

    await db.insert(products).values({
      ...parsed.data,
      sellerId: session.user.id,
    });
    revalidatePath("/dashboard/marketplace");
    
    return { success: true };
  } catch (error) {
    console.error("Error creating product:", error);
    return { success: false, error: "Failed to create product" };
  }
}

// Delete a product
export async function deleteProduct(productId: string) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Not authenticated" };
    }

    // Get the product to check ownership
    const product = await db.query.products.findFirst({
      where: eq(products.id, productId),
    });

    if (!product) {
      return { success: false, error: "Product not found" };
    }

    // Get current user's role
    const { users } = await import("@/lib/db/schema");
    const user = await db.query.users.findFirst({
      where: eq(users.id, session.user.id),
    });

    // Check if user is admin or the seller who created the product
    const isAdmin = user?.role === "admin";
    const isOwner = product.sellerId === session.user.id;

    if (!isAdmin && !isOwner) {
      return { success: false, error: "You can only delete your own products" };
    }

    await db.delete(products).where(eq(products.id, productId));
    revalidatePath("/dashboard/marketplace/admin/products");
    revalidatePath("/dashboard/marketplace");
    return { success: true };
  } catch (error) {
    console.error("Error deleting product:", error);
    return { success: false, error: "Failed to delete product" };
  }
}

// Admin/Owner: Update product — requires authentication and ownership or admin role
export async function updateProduct(productId: string, formData: FormData) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { success: false, error: "Not authenticated" };
    }

    // Fetch both the product and the current user in one go
    const [product, { users }] = await Promise.all([
      db.query.products.findFirst({ where: eq(products.id, productId) }),
      import("@/lib/db/schema"),
    ]);

    if (!product) {
      return { success: false, error: "Product not found" };
    }

    const currentUser = await db.query.users.findFirst({
      where: eq(users.id, session.user.id),
    });

    const isAdmin = currentUser?.role === "admin";
    const isOwner = product.sellerId === session.user.id;

    if (!isAdmin && !isOwner) {
      return { success: false, error: "You can only edit your own products" };
    }

    // Issue D: Validate inputs through Zod before writing to DB.
    // Prevents stock=-9999, price="abc", or oversized strings from reaching the DB.
    const parsed = productSchema.safeParse({
      name: formData.get("name"),
      description: formData.get("description"),
      price: formData.get("price"),
      image: formData.get("image"),
      category: formData.get("category"),
      stock: formData.get("stock"),
      isActive: formData.get("isActive"),
    });
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0].message };
    }

    await db.update(products).set({
      ...parsed.data,
      updatedAt: new Date(),
    }).where(eq(products.id, productId));
    revalidatePath("/dashboard/marketplace");
    revalidatePath("/dashboard/marketplace/admin/products");
    
    return { success: true };
  } catch (error) {
    console.error("Error updating product:", error);
    return { success: false, error: "Failed to update product" };
  }
}

// Admin/Seller: Get all products — admins and sellers see all (including inactive);
// other authenticated users only see active products.
export async function getAllProducts() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return [];
    }

    // Issue 4: Role check — non-privileged users only get active/public products
    const { users } = await import("@/lib/db/schema");
    const currentUser = await db.query.users.findFirst({
      where: eq(users.id, session.user.id),
    });

    const isAdminOrSeller =
      currentUser?.role === "admin" || currentUser?.role === "seller";

    const allProducts = await db.query.products.findMany({
      where: isAdminOrSeller ? undefined : eq(products.isActive, true),
      orderBy: (products, { desc }) => [desc(products.createdAt)],
      with: {
        // Issue C: narrow seller to public-safe columns to prevent leaking password/credits
        // from the server into the RSC payload and admin dashboard client components
        seller: {
          columns: { id: true, name: true, email: true, image: true },
        },
      },
    });
    return allProducts;
  } catch (error) {
    console.error("Error fetching all products:", error);
    return [];
  }
}
