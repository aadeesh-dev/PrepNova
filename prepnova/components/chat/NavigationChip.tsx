"use client";

import Link from "next/link";

interface NavigationChipProps {
  href: string;
  label: string;
}

/**
 * A clickable pill chip rendered inside chat messages.
 * Appears when the AI includes a relative app link like [Go to Settings](/dashboard/settings/preferences).
 * Using Next.js Link ensures client-side navigation (no full page reload).
 */
export function NavigationChip({ href, label }: NavigationChipProps) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium
                 border transition-all duration-150 no-underline
                 bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100 hover:border-blue-400
                 dark:bg-blue-900/20 dark:border-blue-700 dark:text-blue-300 dark:hover:bg-blue-900/40
                 cursor-pointer select-none"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 16 16"
        fill="currentColor"
        className="w-3 h-3 shrink-0"
      >
        <path
          fillRule="evenodd"
          d="M6.22 4.22a.75.75 0 0 1 1.06 0l3.25 3.25a.75.75 0 0 1 0 1.06l-3.25 3.25a.75.75 0 0 1-1.06-1.06L8.94 8 6.22 5.28a.75.75 0 0 1 0-1.06Z"
          clipRule="evenodd"
        />
      </svg>
      {label}
    </Link>
  );
}
