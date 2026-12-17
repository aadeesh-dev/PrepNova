import { Suspense } from "react";
import { connection } from "next/server";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { PreferencesPageClient } from "@/components/settings/PreferencesPageClient";

async function PreferencesContent() {
  await connection();
  const session = await auth();

  if (!session?.user?.email) {
    redirect("/");
  }

  const userData = await db.query.users.findFirst({
    where: eq(users.email, session.user.email),
  });

  if (!userData) {
    redirect("/");
  }

  return <PreferencesPageClient user={userData} />;
}

export default function PreferencesPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 animate-pulse">
          <div className="h-96 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700" />
          <div className="h-64 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700" />
        </div>
      }
    >
      <PreferencesContent />
    </Suspense>
  );
}
