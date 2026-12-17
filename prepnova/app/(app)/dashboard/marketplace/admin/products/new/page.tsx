import { Suspense } from "react";
import { connection } from "next/server";
import { createProduct } from "@/lib/marketplace/admin-actions";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

async function NewProductContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const currentUser = await db.query.users.findFirst({
    where: eq(users.id, session.user.id),
  });
  if (currentUser?.role !== "admin" && currentUser?.role !== "seller") {
    redirect("/dashboard");
  }

  async function handleSubmit(formData: FormData) {
    "use server";
    const result = await createProduct(formData);
    if (result.success) {
      redirect("/dashboard/marketplace/admin/products");
    }
  }

  const inputClass = "w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 placeholder:text-gray-400 dark:placeholder:text-gray-600 focus:outline-none focus:ring-2 focus:ring-indigo-200 dark:focus:ring-indigo-500/30 focus:border-indigo-300 dark:focus:border-indigo-500/50 transition-all";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <Link href="/dashboard/marketplace/admin/products">
          <Button variant="ghost" className="mb-4 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Products
          </Button>
        </Link>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100">Add New Product</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">Create a new product for your marketplace</p>
      </div>

      {/* Form */}
      <form action={handleSubmit} className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6">
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Product Name</label>
            <input type="text" name="name" required placeholder="Enter product name" className={inputClass} />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Description</label>
            <textarea name="description" rows={4} required placeholder="Describe your product..." className={inputClass} />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Price (₹)</label>
              <input type="number" name="price" step="0.01" required placeholder="0.00" className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Stock</label>
              <input type="number" name="stock" required placeholder="0" className={inputClass} />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Image URL</label>
            <input type="url" name="image" required placeholder="https://example.com/image.jpg" className={inputClass} />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Category</label>
            <select name="category" required className={inputClass}>
              <option value="">Select a category</option>
              <option value="Heritage & Crafts">Heritage &amp; Crafts</option>
              <option value="Education & Books">Education &amp; Books</option>
              <option value="Agriculture & Food">Agriculture &amp; Food</option>
              <option value="Healthcare & Wellness">Healthcare &amp; Wellness</option>
              <option value="Technology">Technology</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              name="isActive"
              id="isActive"
              defaultChecked
              value="true"
              className="w-4 h-4 text-indigo-600 border-gray-300 dark:border-gray-600 rounded focus:ring-indigo-500"
            />
            <label htmlFor="isActive" className="text-sm font-medium text-gray-700 dark:text-gray-300">
              Product is active and visible in marketplace
            </label>
          </div>

          <div className="flex gap-3 pt-4 border-t border-gray-100 dark:border-gray-800">
            <Button type="submit" className="flex-1 bg-indigo-500 hover:bg-indigo-600 text-white">
              Create Product
            </Button>
            <Link href="/dashboard/marketplace/admin/products" className="flex-1">
              <Button type="button" variant="outline" className="w-full border-gray-200 dark:border-gray-700">
                Cancel
              </Button>
            </Link>
          </div>
        </div>
      </form>
    </div>
  );
}

export default function NewProductPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 animate-pulse">
          <div className="h-9 w-48 rounded-xl bg-gray-200 dark:bg-gray-800" />
          <div className="h-96 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700" />
        </div>
      }
    >
      <NewProductContent />
    </Suspense>
  );
}
