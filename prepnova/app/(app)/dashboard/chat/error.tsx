"use client";

import { useEffect } from "react";
import { MessageSquare, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ChatError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[Chat] Error:", error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-6 text-center p-8">
      <div className="rounded-full bg-red-50 dark:bg-red-900/20 p-6">
        <MessageSquare className="h-12 w-12 text-red-500" />
      </div>
      <div className="space-y-2">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
          Chat unavailable
        </h2>
        <p className="text-gray-500 dark:text-gray-400 max-w-sm">
          Something went wrong loading the chat. Your conversation history is safe.
        </p>
      </div>
      <Button onClick={reset} variant="outline" className="gap-2">
        <RotateCcw className="h-4 w-4" />
        Try again
      </Button>
    </div>
  );
}
