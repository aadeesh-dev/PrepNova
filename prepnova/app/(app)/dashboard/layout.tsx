import { Suspense } from "react";
import { connection } from "next/server";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { users, cartItems } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { DashboardLayoutClient } from "./layout-client";
import { AccentColorProvider } from "@/components/providers/AccentColorProvider";

async function DashboardAuthShell({ children }: { children: React.ReactNode }) {
  await connection();
  const session = await auth();

  if (!session?.user?.email) {
    redirect("/login");
  }

  const user = await db.query.users.findFirst({
    where: eq(users.email, session.user.email),
  });

  if (!user) {
    redirect("/login");
  }

  const cart = await db.query.cartItems.findMany({
    where: eq(cartItems.userId, user.id),
  });
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <AccentColorProvider accentColor={user.accentColor || "#3b82f6"}>
      <DashboardLayoutClient user={user} cartCount={cartCount}>
        {children}
      </DashboardLayoutClient>
    </AccentColorProvider>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen bg-[#f8faff] dark:bg-[#080910]">
          <div className="hidden lg:block w-64 border-r border-gray-200/80 dark:border-white/[0.08] bg-white/90 dark:bg-[#0b0c16]" />
          <div className="flex-1 flex flex-col">
            <div className="h-14 sm:h-16 border-b border-gray-200/80 dark:border-white/[0.08] bg-white/90 dark:bg-[#0b0c16]" />
            <div className="flex-1 p-4 sm:p-6" />
          </div>
        </div>
      }
    >
      <DashboardAuthShell>{children}</DashboardAuthShell>
    </Suspense>
  );
}
