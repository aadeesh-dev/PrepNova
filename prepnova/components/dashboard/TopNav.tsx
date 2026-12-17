"use client";

import { signOut } from "next-auth/react";
import { usePathname } from "next/navigation";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Home, LogOut, Menu, ChevronLeft, ChevronRight, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";

interface TopNavProps {
  user: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
  cartCount?: number;
  onMenuClick?: () => void;
  onToggleSidebar?: () => void;
  sidebarCollapsed?: boolean;
}

const ROUTE_TITLES: { prefix: string; title: string; subtitle?: string }[] = [
  { prefix: "/dashboard/settings", title: "Settings", subtitle: "Account, security & offline Ollama AI" },
  { prefix: "/dashboard/exams", title: "Exam Catalog", subtitle: "JEE, NEET, CLAT, UPSC & more" },
  { prefix: "/dashboard/mock-tests", title: "AI Mock Tests", subtitle: "Adaptive exam practice & evaluation" },
  { prefix: "/dashboard/progress", title: "My Progress", subtitle: "Accuracy trends & topic mastery" },
  { prefix: "/dashboard/predictor", title: "AI Rank Predictor", subtitle: "Smart rank estimation & insights" },
  { prefix: "/dashboard/chat", title: "AI Tutor Chat", subtitle: "Gemini + Offline Ollama with KaTeX & ASL" },
  { prefix: "/dashboard/swarm", title: "AI Study Swarm", subtitle: "Multi-agent explainer, quizzer & planner" },
  { prefix: "/dashboard/marketplace/admin", title: "Manage Resources", subtitle: "Books, notes & study kits" },
  { prefix: "/dashboard/marketplace/seller", title: "Seller Orders", subtitle: "Order fulfillment & tracking" },
  { prefix: "/dashboard/marketplace", title: "Book & Notes Exchange", subtitle: "Affordable study materials for students" },
  { prefix: "/dashboard/scheduler", title: "Study Scheduler", subtitle: "Exam timelines & daily study plan" },
  { prefix: "/dashboard/map", title: "Learning Hubs Map", subtitle: "Exam centers, KVs & rural study hubs" },
  { prefix: "/dashboard/performance", title: "Performance", subtitle: "Core Web Vitals telemetry" },
  { prefix: "/dashboard/admin", title: "Admin", subtitle: "Users, roles & permissions" },
];

export function TopNav({ user, cartCount = 0, onMenuClick, onToggleSidebar, sidebarCollapsed }: TopNavProps) {
  const pathname = usePathname();
  const initials =
    user.name
      ?.split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase() || "U";

  const matched = ROUTE_TITLES.find((r) => pathname.startsWith(r.prefix));
  const title = matched?.title ?? "Dashboard";
  const subtitle = matched?.subtitle ?? `Welcome back, ${user.name || "Learner"}!`;

  return (
    <header className="relative z-[120] h-14 sm:h-16 border-b border-gray-200/80 dark:border-white/[0.08] bg-white/85 dark:bg-[#0b0c16]/85 backdrop-blur-xl">
      {onToggleSidebar && (
        <button
          type="button"
          onClick={onToggleSidebar}
          className="hidden lg:flex absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 z-[140] h-7 w-7 items-center justify-center rounded-full border border-gray-300 dark:border-white/20 bg-white dark:bg-[#141628] shadow-md transition-all duration-200 hover:scale-110 active:scale-95 text-gray-700 dark:text-zinc-200 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {sidebarCollapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
        </button>
      )}

      <div className="flex h-full items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-3 min-w-0">
          {onMenuClick && (
            <button
              onClick={onMenuClick}
              className="lg:hidden p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 touch-target"
              aria-label="Open menu"
            >
              <Menu className="h-6 w-6 text-gray-600 dark:text-gray-300" />
            </button>
          )}

          <div className="min-w-0">
            <p className="text-base sm:text-xl font-bold text-gray-900 dark:text-gray-100 truncate">
              {title}
            </p>
            <p className="hidden sm:block text-xs text-gray-500 dark:text-gray-400 truncate">
              {subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
          <ThemeToggle />

          <Link href="/dashboard/marketplace/cart" className="relative">
            <Button variant="outline" size="icon-sm" aria-label="Study Cart" className="dark:border-white/[0.12] dark:bg-white/[0.03] dark:hover:bg-white/[0.08]">
              <ShoppingBag className="h-4 w-4" />
            </Button>
            {cartCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 h-4 min-w-4 px-1 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </Link>

          <div className="hidden sm:flex items-center gap-3">
            <Avatar className="h-8 w-8 sm:h-9 sm:w-9">
              <AvatarImage src={user.image || undefined} alt={user.name || "User"} />
              <AvatarFallback
                className="text-white text-sm"
                style={{
                  background:
                    "linear-gradient(to bottom right, rgb(var(--accent-rgb)), rgb(var(--accent-lighter-rgb)))",
                }}
              >
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="hidden md:block">
              <div className="text-sm font-medium text-gray-900 dark:text-gray-100">{user.name}</div>
              <div className="text-xs text-gray-500 dark:text-gray-400">{user.email}</div>
            </div>
          </div>

          <Link href="/">
            <Button variant="outline" size="sm" className="gap-2 dark:border-white/[0.12] dark:bg-white/[0.03] dark:hover:bg-white/[0.08]">
              <Home className="h-4 w-4" />
              <span className="hidden md:inline">Home</span>
            </Button>
          </Link>

          <Button
            variant="outline"
            size="sm"
            onClick={() => signOut({ callbackUrl: "/" })}
            className="gap-2 dark:border-white/[0.12] dark:bg-white/[0.03] dark:hover:bg-white/[0.08]"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden md:inline">Logout</span>
          </Button>
        </div>
      </div>
    </header>
  );
}
