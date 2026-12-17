"use client";

import { useState } from "react";
import { reorderOrder } from "@/lib/marketplace/actions";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";

interface ReorderButtonProps {
  orderId: string;
}

export function ReorderButton({ orderId }: ReorderButtonProps) {
  const router = useRouter();
  const [isReordering, setIsReordering] = useState(false);

  const handleReorder = async () => {
    if (!confirm("Create a new order with the same items?")) {
      return;
    }

    setIsReordering(true);
    const result = await reorderOrder(orderId);

    if (result.success) {
      alert("Order created successfully!");
      // We know orderId exists if success is true based on the return type
      // but TS needs help verifying discrimination or exact shape access
      if ('orderId' in result) {
        router.push(`/dashboard/marketplace/orders/${result.orderId}`);
      }
    } else {
      // If success is false, we know it's the error branch
      if ('error' in result) {
        alert(result.error || "Failed to create order");
      } else {
        alert("Failed to create order");
      }
      setIsReordering(false);
    }
  };

  return (
    <Button
      onClick={handleReorder}
      disabled={isReordering}
      variant="outline"
      className="w-full border-blue-300 dark:border-blue-700 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20"
    >
      <RefreshCw className={`h-4 w-4 mr-2 ${isReordering ? "animate-spin" : ""}`} />
      {isReordering ? "Creating Order..." : "Reorder"}
    </Button>
  );
}
