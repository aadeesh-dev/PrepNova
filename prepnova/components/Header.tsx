import Link from "next/link";
import Image from "next/image";
import { ThemeToggle } from "@/components/theme-toggle";
import { type ReactNode } from "react";
import { HeaderAuthClientButton } from "@/components/HeaderAuthClientButton";

interface HeaderProps {
  authSlot?: ReactNode;
}

export function Header({ authSlot = <HeaderAuthClientButton /> }: HeaderProps) {
  return (
    <header className="fixed top-0 left-0 right-0 z-50 bg-white/80 dark:bg-black/80 backdrop-blur-md border-b border-gray-200 dark:border-zinc-900">
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 sm:h-16">
          <Link href="/" className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg overflow-hidden flex items-center justify-center flex-shrink-0 bg-white/10">
              <Image
                src="/logo.png"
                alt="PrepNova Logo"
                width={32}
                height={32}
                className="object-contain"
              />
            </div>
            <span
              className="hidden xs:block text-lg sm:text-xl font-bold"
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

          <div className="flex items-center gap-1 sm:gap-2">
            <nav className="hidden md:flex items-center gap-1">
              <Link
                href="/features"
                className="text-sm font-medium px-3 py-1.5 rounded-md text-gray-600 dark:text-zinc-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-zinc-800/50 transition-all"
              >
                Features
              </Link>
              <Link
                href="/about"
                className="text-sm font-medium px-3 py-1.5 rounded-md text-gray-600 dark:text-zinc-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-zinc-800/50 transition-all"
              >
                About &amp; Wins
              </Link>
              <Link
                href="/dashboard/mock-tests"
                className="text-sm font-medium px-3 py-1.5 rounded-md text-gray-600 dark:text-zinc-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-zinc-800/50 transition-all"
              >
                Mock Tests
              </Link>
            </nav>
            <Link
              href="/about"
              className="md:hidden text-sm font-medium px-2.5 py-1.5 rounded-md text-gray-600 dark:text-zinc-300 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-zinc-800/50 transition-all"
            >
              About
            </Link>
            <ThemeToggle />
            {authSlot}
          </div>
        </div>
      </div>
    </header>
  );
}
