"use client";

import { useState } from "react";
import { AppSidebar } from "@/components/dashboard/AppSidebar";
import { TopNav } from "@/components/dashboard/TopNav";
import { MobileBottomNav } from "@/components/dashboard/MobileBottomNav";

interface DashboardLayoutProps {
  children: React.ReactNode;
  user: {
    id: string;
    name?: string | null;
    email?: string | null;
    image?: string | null;
    role?: string | null;
    credits?: number | null;
  };
  cartCount: number;
}

export function DashboardLayoutClient({ children, user, cartCount }: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <div className="relative flex h-screen bg-[#f8faff] dark:bg-[#080910] text-gray-900 dark:text-white overflow-hidden">
      {/* Unified subtle aurora matching Homepage */}
      <div
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            "radial-gradient(circle at 18% 12%, rgba(59,130,246,0.08), transparent 40%), radial-gradient(circle at 86% 22%, rgba(16,185,129,0.07), transparent 38%), radial-gradient(circle at 55% 88%, rgba(139,92,246,0.07), transparent 45%)",
        }}
      />

      <AppSidebar
        user={user}
        isOpen={sidebarOpen}
        isCollapsed={sidebarCollapsed}
        onClose={() => setSidebarOpen(false)}
        onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      <div className="relative flex-1 flex flex-col min-w-0">
        <TopNav
          user={user}
          cartCount={cartCount}
          onMenuClick={() => setSidebarOpen(true)}
          onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)}
          sidebarCollapsed={sidebarCollapsed}
        />

        <main
          className="flex-1 overflow-y-auto p-4 sm:p-6 pb-20 lg:pb-6 mobile-scroll"
          data-user-name={user.name || ""}
        >
          {children}
        </main>

        <MobileBottomNav />
      </div>
    </div>
  );
}
