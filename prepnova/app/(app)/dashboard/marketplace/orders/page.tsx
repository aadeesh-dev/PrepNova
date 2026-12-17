import { Suspense } from "react";
import { connection } from "next/server";
import { getOrders } from "@/lib/marketplace/actions";
import { OrdersClient } from "@/components/marketplace/OrdersClient";

async function OrdersContent() {
  await connection();
  const orders = await getOrders();
  return <OrdersClient orders={orders} />;
}

export default function OrdersPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 animate-pulse">
          <div className="h-9 w-40 rounded-xl bg-gray-200 dark:bg-gray-800" />
          <div className="h-32 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700" />
        </div>
      }
    >
      <OrdersContent />
    </Suspense>
  );
}
