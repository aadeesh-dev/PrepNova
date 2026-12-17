import { Suspense } from "react";
import { connection } from "next/server";
import { getProduct } from "@/lib/marketplace/actions";
import { updateProduct } from "@/lib/marketplace/admin-actions";
import { notFound, redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

async function EditProductContent({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  await connection();
  const session = await auth();
  if (!session?.user?.email) {
    redirect("/dashboard");
  }

  // Check if user is admin or seller
  const user = await db.query.users.findFirst({
    where: eq(users.email, session.user.email),
  });

  if (!user || (user.role !== "admin" && user.role !== "seller")) {
    redirect("/dashboard");
  }

  const { productId } = await params;
  const product = await getProduct(productId);

  if (!product) {
    notFound();
  }

  async function handleUpdate(formData: FormData) {
    "use server";
    const result = await updateProduct(productId, formData);
    if (result.success) {
      redirect("/dashboard/marketplace/admin/products");
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link href="/dashboard/marketplace/admin/products">
          <Button variant="ghost" className="mb-4 dark:hover:bg-gray-800">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Products
          </Button>
        </Link>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">
          Edit Product
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mt-1">
          Update product information
        </p>
      </div>

      {/* Form */}
      <form action={handleUpdate} className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-800 p-6">
        <div className="space-y-6">
          {/* Product Name */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Product Name
            </label>
            <input
              type="text"
              name="name"
              defaultValue={product.name}
              required
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Description
            </label>
            <textarea
              name="description"
              defaultValue={product.description}
              rows={4}
              required
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Price and Stock */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Price (₹)
              </label>
              <input
                type="number"
                name="price"
                defaultValue={product.price}
                step="0.01"
                required
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Stock
              </label>
              <input
                type="number"
                name="stock"
                defaultValue={product.stock}
                required
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Image URL */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Image URL
            </label>
            <input
              type="url"
              name="image"
              defaultValue={product.image}
              required
              placeholder="https://example.com/image.jpg"
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Category */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Category
            </label>
            <select
              name="category"
              defaultValue={product.category}
              required
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 focus:ring-2 focus:ring-indigo-500"
            >
              <option value="Heritage & Crafts">Heritage &amp; Crafts</option>
              <option value="Education & Books">Education &amp; Books</option>
              <option value="Agriculture & Food">Agriculture &amp; Food</option>
              <option value="Healthcare & Wellness">Healthcare &amp; Wellness</option>
              <option value="Technology">Technology</option>
              <option value="Other">Other</option>
            </select>
          </div>

          {/* Active Status */}
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              name="isActive"
              id="isActive"
              defaultChecked={product.isActive}
              value="true"
              className="w-4 h-4 text-indigo-600 border-gray-300 dark:border-gray-600 rounded focus:ring-indigo-500"
            />
            <label htmlFor="isActive" className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Product is active and visible in marketplace
            </label>
          </div>

          {/* Submit Button */}
          <div className="flex gap-3 pt-4">
            <Button
              type="submit"
              className="flex-1 bg-indigo-500 hover:bg-indigo-600 text-white"
            >
              Update Product
            </Button>
            <Link href="/dashboard/marketplace/admin/products" className="flex-1">
              <Button type="button" variant="outline" className="w-full dark:border-gray-700">
                Cancel
              </Button>
            </Link>
          </div>
        </div>
      </form>
    </div>
  );
}

export default function EditProductPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 animate-pulse">
          <div className="h-9 w-48 rounded-xl bg-gray-200 dark:bg-gray-800" />
          <div className="h-96 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700" />
        </div>
      }
    >
      <EditProductContent params={params} />
    </Suspense>
  );
}
