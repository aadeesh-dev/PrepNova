import { Suspense } from "react";
import { connection } from "next/server";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { SettingsLandingClient } from "@/components/settings/SettingsLandingClient";

async function SettingsContent() {
  await connection();
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/");
  }

  return <SettingsLandingClient />;
}

export default function SettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-44 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700" />
          ))}
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
