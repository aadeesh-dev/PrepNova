"use client";

import Link from "next/link";
import { User, Palette, AlertTriangle, ChevronRight, Shield, BookOpen } from "lucide-react";

const SETTINGS_CATEGORIES = [
  {
    name: "Profile",
    description: "Manage your personal information, email, and avatar.",
    href: "/dashboard/settings/profile",
    icon: User,
    iconBg: "bg-blue-50 dark:bg-blue-900/20",
    iconColor: "text-blue-600 dark:text-blue-400",
    danger: false,
  },
  {
    name: "Security",
    description: "Review active sessions, login history, and passkeys.",
    href: "/dashboard/settings/security",
    icon: Shield,
    iconBg: "bg-purple-50 dark:bg-purple-900/20",
    iconColor: "text-purple-600 dark:text-purple-400",
    danger: false,
  },
  {
    name: "Preferences",
    description: "Customize theme mode, accent color, and local Ollama AI.",
    href: "/dashboard/settings/preferences",
    icon: Palette,
    iconBg: "bg-amber-50 dark:bg-amber-900/20",
    iconColor: "text-amber-600 dark:text-amber-400",
    danger: false,
  },
  {
    name: "Danger Zone",
    description: "Permanently delete your account and associated data.",
    href: "/dashboard/settings/danger",
    icon: AlertTriangle,
    iconBg: "bg-red-50 dark:bg-red-900/20",
    iconColor: "text-red-600 dark:text-red-400",
    danger: true,
  },
] as const;

export function SettingsLandingClient() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {SETTINGS_CATEGORIES.map((category) => {
          const Icon = category.icon;
          return (
            <Link
              key={category.name}
              href={category.href}
              className={`group flex flex-col justify-between rounded-2xl border bg-white dark:bg-gray-800 p-6 shadow-sm transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 ${
                category.danger
                  ? "border-red-200/80 dark:border-red-900/50 hover:border-red-300 dark:hover:border-red-800"
                  : "border-gray-200 dark:border-gray-700 hover:border-[rgb(var(--accent-rgb))]/50"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-4 mb-4">
                  <div className={`p-3 rounded-xl ${category.iconBg} ${category.iconColor}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <ChevronRight className="w-5 h-5 text-gray-400 dark:text-gray-500 group-hover:text-gray-700 dark:group-hover:text-gray-200 group-hover:translate-x-0.5 transition-all" />
                </div>

                <h2 className="text-base font-semibold text-gray-900 dark:text-gray-100 mb-1">
                  {category.name}
                </h2>
                <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
                  {category.description}
                </p>
              </div>

              <div
                className={`mt-5 pt-4 border-t border-gray-100 dark:border-gray-700/70 flex items-center gap-1.5 text-xs font-semibold ${
                  category.danger
                    ? "text-red-600 dark:text-red-400"
                    : "text-gray-500 dark:text-gray-400 group-hover:text-[rgb(var(--accent-rgb))]"
                } transition-colors`}
              >
                <span>{category.danger ? "Manage danger zone" : `Configure ${category.name.toLowerCase()}`}</span>
                <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Subtle footer helper */}
      <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-gray-100 dark:bg-gray-700/60 text-gray-600 dark:text-gray-300">
            <BookOpen className="w-4 h-4" />
          </div>
          <div>
            <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
              Setting up Offline AI (Ollama) or Passkeys?
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Explore PrepNova&apos;s offline-first architecture, features, and mission.
            </p>
          </div>
        </div>
        <Link
          href="/features"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[rgb(var(--accent-rgb))] hover:underline whitespace-nowrap"
        >
          Explore features
          <ChevronRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}
