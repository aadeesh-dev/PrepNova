import { Suspense } from "react";
import { connection } from "next/server";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { SecurityPageClient } from "@/components/settings/SecurityPageClient";

async function SecurityContent() {
  await connection();
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/");
  }

  return <SecurityPageClient />;
}

export default function SecurityPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 animate-pulse">
          <div className="h-11 w-80 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700" />
          <div className="h-64 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700" />
        </div>
      }
    >
      <SecurityContent />
    </Suspense>
  );
}
