"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

interface MobileMenuProps {
  isOpen: boolean;
  onClose: () => void;
  session: { user?: { name?: string | null } } | null;
}

export function MobileMenu({ isOpen, onClose, session }: MobileMenuProps) {
  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 bg-black/50 z-[100] lg:hidden pointer-events-auto"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 w-64 bg-white dark:bg-gray-900 shadow-xl z-[110] lg:hidden pointer-events-auto">
        <div className="flex flex-col h-full">
          <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-700">
            <span
              className="text-lg font-bold"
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
            <button
              onClick={onClose}
              className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 active:bg-gray-200 dark:active:bg-gray-700"
              type="button"
              aria-label="Close menu"
            >
              <X className="h-5 w-5 text-gray-600 dark:text-gray-300" />
            </button>
          </div>

          <nav className="flex-1 p-4 flex flex-col gap-2">
            <Link
              href="/features"
              onClick={onClose}
              className="px-4 py-3 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-base font-medium text-gray-700 dark:text-gray-200"
            >
              Features
            </Link>
            <Link
              href="/about"
              onClick={onClose}
              className="px-4 py-3 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-base font-medium text-gray-700 dark:text-gray-200"
            >
              About &amp; Wins
            </Link>

            <div className="h-px bg-gray-200 dark:bg-gray-800 my-2" />

            {session?.user ? (
              <Link href="/dashboard" onClick={onClose}>
                <Button
                  variant="default"
                  className="w-full text-white"
                  style={{
                    background:
                      "linear-gradient(to right, rgb(var(--accent-rgb)), rgb(var(--accent-lighter-rgb)))",
                  }}
                >
                  Dashboard
                </Button>
              </Link>
            ) : (
              <Link href="/login" onClick={onClose}>
                <Button
                  variant="default"
                  className="w-full text-white"
                  style={{
                    background:
                      "linear-gradient(to right, rgb(var(--accent-rgb)), rgb(var(--accent-lighter-rgb)))",
                  }}
                >
                  Login
                </Button>
              </Link>
            )}
          </nav>
        </div>
      </div>
    </>
  );
}
