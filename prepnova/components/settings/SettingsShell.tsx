"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutGrid, User, Shield, Palette, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

const SETTINGS_TABS = [
  {
    name: "Overview",
    href: "/dashboard/settings",
    icon: LayoutGrid,
    exact: true,
    danger: false,
  },
  {
    name: "Profile",
    href: "/dashboard/settings/profile",
    icon: User,
    exact: false,
    danger: false,
  },
  {
    name: "Security",
    href: "/dashboard/settings/security",
    icon: Shield,
    exact: false,
    danger: false,
  },
  {
    name: "Preferences",
    href: "/dashboard/settings/preferences",
    icon: Palette,
    exact: false,
    danger: false,
  },
  {
    name: "Danger Zone",
    href: "/dashboard/settings/danger",
    icon: AlertTriangle,
    exact: false,
    danger: true,
  },
] as const;

export function SettingsShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-8">
      {/* Unified Settings Header */}
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-gray-100 tracking-tight">
            Settings
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Manage your profile, security, appearance, and account preferences.
          </p>
        </div>

        {/* Persistent Sub-Navigation Tabs */}
        <nav
          aria-label="Settings sections"
          className="flex items-center gap-1 border-b border-gray-200 dark:border-gray-700 overflow-x-auto scrollbar-hide"
        >
          {SETTINGS_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = tab.exact
              ? pathname === tab.href
              : pathname.startsWith(tab.href);

            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "inline-flex items-center gap-2 px-3.5 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors -mb-px",
                  isActive
                    ? tab.danger
                      ? "border-red-600 text-red-600 dark:border-red-400 dark:text-red-400"
                      : "border-[rgb(var(--accent-rgb))] text-[rgb(var(--accent-rgb))]"
                    : "border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:border-gray-300 dark:hover:border-gray-600"
                )}
              >
                <Icon className="w-4 h-4 flex-shrink-0" />
                <span>{tab.name}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Active Settings View */}
      <div>{children}</div>
    </div>
  );
}
