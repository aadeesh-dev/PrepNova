import { Suspense } from "react";
import { connection } from "next/server";
import { getSellerOrders } from "@/lib/marketplace/seller-order-actions";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { SellerOrdersClient } from "@/components/marketplace/SellerOrdersClient";

async function SellerOrdersContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.email) {
    redirect("/dashboard");
  }

  const currentUser = await db.query.users.findFirst({
    where: eq(users.email, session.user.email),
  });

  if (!currentUser || (currentUser.role !== "seller" && currentUser.role !== "admin")) {
    redirect("/dashboard");
  }

  const orders = await getSellerOrders();
  const isAdminView = orders.length > 0 && "isAdminView" in orders[0] ? orders[0].isAdminView : false;

  return <SellerOrdersClient orders={orders} isAdminView={isAdminView} />;
}

export default function SellerOrdersPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 animate-pulse">
          <div className="h-9 w-48 rounded-xl bg-gray-200 dark:bg-gray-800" />
          <div className="h-48 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700" />
        </div>
      }
    >
      <SellerOrdersContent />
    </Suspense>
  );
}
