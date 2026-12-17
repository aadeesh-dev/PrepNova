"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Home,
  BookOpen,
  Brain,
  TrendingUp,
  Sparkles,
  Calendar,
  ShoppingBag,
  MessageSquare,
  Zap,
  Map,
  Settings,
  Activity,
  Shield,
  Package,
  ShoppingCart,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const navItems = [
  { name: "Home", href: "/dashboard", icon: Home },
  { name: "Exams", href: "/dashboard/exams", icon: BookOpen },
  { name: "Mock Tests", href: "/dashboard/mock-tests", icon: Brain },
  { name: "My Progress", href: "/dashboard/progress", icon: TrendingUp },
  { name: "AI Predictor", href: "/dashboard/predictor", icon: Sparkles },
  { name: "AI Tutor Chat", href: "/dashboard/chat", icon: MessageSquare },
  { name: "AI Study Swarm", href: "/dashboard/swarm", icon: Zap },
  { name: "Study Scheduler", href: "/dashboard/scheduler", icon: Calendar },
  { name: "Learning Hubs Map", href: "/dashboard/map", icon: Map },
  { name: "Book Exchange", href: "/dashboard/marketplace", icon: ShoppingBag },
  { name: "Settings", href: "/dashboard/settings", icon: Settings },
  { name: "Manage Resources", href: "/dashboard/marketplace/admin/products", icon: Package, sellerOnly: true },
  { name: "Orders", href: "/dashboard/marketplace/seller/orders", icon: ShoppingCart, sellerOnly: true },
  { name: "Performance", href: "/dashboard/performance", icon: Activity, adminOnly: true },
  { name: "Admin", href: "/dashboard/admin/users", icon: Shield, adminOnly: true },
];

interface AppSidebarProps {
  user: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
    role?: string | null;
    credits?: number | null;
  };
  isOpen?: boolean;
  isCollapsed?: boolean;
  onClose?: () => void;
  onToggleSidebar?: () => void;
}

export function AppSidebar({ user, isOpen = true, isCollapsed = false, onClose }: AppSidebarProps) {
  const pathname = usePathname();

  return (
    <>
      {isOpen && onClose && (
        <div
          className="fixed inset-0 bg-black/50 z-[100] lg:hidden pointer-events-auto"
          onClick={onClose}
        />
      )}

      <div className="relative">
        <aside
          className={cn(
            "fixed lg:relative h-screen border-r border-gray-200/80 dark:border-white/[0.08] bg-white/90 dark:bg-[#0b0c16]/90 backdrop-blur-xl z-[110] flex flex-col",
            "transition-all duration-300 ease-in-out overflow-hidden",
            isCollapsed ? "w-20" : "w-64",
            "lg:translate-x-0",
            isOpen ? "translate-x-0" : "-translate-x-full"
          )}
        >
          {onClose && (
            <button
              onClick={onClose}
              className="lg:hidden absolute right-4 top-4 p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 z-10"
              aria-label="Close menu"
              type="button"
            >
              <X className="h-5 w-5 text-gray-600 dark:text-gray-300" />
            </button>
          )}

          <div className="flex h-16 items-center border-b border-gray-200/80 dark:border-white/[0.08] px-4 flex-shrink-0">
            <Link href="/dashboard" className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg overflow-hidden flex items-center justify-center flex-shrink-0 bg-blue-50 dark:bg-white/10">
                <Image src="/logo.png" alt="PrepNova Logo" width={32} height={32} className="object-contain" />
              </div>
              <span
                className={cn(
                  "text-xl font-bold whitespace-nowrap transition-opacity duration-300",
                  isCollapsed ? "opacity-0 w-0" : "opacity-100"
                )}
                style={{
                  background:
                    "linear-gradient(to right, rgb(var(--accent-rgb)), rgb(var(--accent-lighter-rgb)))",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  backgroundClip: "text",
                }}
              >
                PrepNova
              </span>
            </Link>
          </div>

          <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto mobile-scroll">
            {navItems
              .filter((item) => {
                if (item.adminOnly && user.role !== "admin") return false;
                if (item.sellerOnly && user.role !== "seller" && user.role !== "admin") return false;
                return true;
              })
              .map((item) => {
                const Icon = item.icon;
                let isActive = false;
                if (item.href === "/dashboard") {
                  isActive = pathname === "/dashboard";
                } else if (item.href === "/dashboard/marketplace") {
                  isActive = pathname.startsWith("/dashboard/marketplace") && !pathname.includes("/admin");
                } else {
                  isActive = pathname.startsWith(item.href);
                }

                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={onClose}
                    title={isCollapsed ? item.name : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                      isActive
                        ? "text-white shadow-sm"
                        : "text-gray-700 dark:text-zinc-300 hover:bg-gray-100/80 dark:hover:bg-white/[0.06]"
                    )}
                    style={
                      isActive
                        ? {
                            background:
                              "linear-gradient(to right, rgb(var(--accent-rgb)), rgb(var(--accent-lighter-rgb)))",
                          }
                        : undefined
                    }
                  >
                    <Icon className="h-5 w-5 flex-shrink-0" />
                    {!isCollapsed && <span className="truncate">{item.name}</span>}
                  </Link>
                );
              })}
          </nav>
        </aside>
      </div>
    </>
  );
}
