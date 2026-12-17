"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Brain, MessageSquare, Zap, Settings } from "lucide-react";
import { cn } from "@/lib/utils";

export function MobileBottomNav() {
  const pathname = usePathname();

  const navItems = [
    { name: "Home", href: "/dashboard", icon: Home },
    { name: "Tests", href: "/dashboard/mock-tests", icon: Brain },
    { name: "Tutor", href: "/dashboard/chat", icon: MessageSquare },
    { name: "Swarm", href: "/dashboard/swarm", icon: Zap },
    { name: "Settings", href: "/dashboard/settings", icon: Settings },
  ];

  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/90 dark:bg-[#0b0c16]/90 backdrop-blur-xl border-t border-gray-200/80 dark:border-white/[0.08] safe-area-inset-bottom">
      <div className="grid grid-cols-5 h-16">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            item.href === "/dashboard" ? pathname === "/dashboard" : pathname.startsWith(item.href);

          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 text-xs font-medium transition-colors touch-target",
                !isActive && "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
              )}
              style={isActive ? { color: "rgb(var(--accent-rgb))" } : undefined}
            >
              <Icon className={cn("h-5 w-5", isActive && "fill-current")} />
              <span>{item.name}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
