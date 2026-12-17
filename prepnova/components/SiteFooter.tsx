import Link from "next/link";
import { APP_VERSION_LABEL, AUTHOR, HACKBOILER_URL } from "@/lib/site-config";

export function SiteFooter() {
  return (
    <footer className="border-t border-gray-100 dark:border-white/[0.05] py-8 px-6">
      <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-gray-500 dark:text-zinc-500">
        <p className="text-center sm:text-left">
          Made with ❤️ by{" "}
          <a
            href={AUTHOR.github}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-gray-600 dark:text-zinc-400 hover:text-blue-500 dark:hover:text-blue-400 transition-colors"
          >
            {AUTHOR.name}
          </a>{" "}
          · Built on{" "}
          <a
            href={HACKBOILER_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-gray-600 dark:text-zinc-400 hover:text-blue-500 dark:hover:text-blue-400 transition-colors"
          >
            HackBoiler
          </a>{" "}
          · PrepNova {APP_VERSION_LABEL}
        </p>
        <nav className="flex items-center gap-4">
          <Link href="/features" className="hover:text-gray-700 dark:hover:text-zinc-300 transition-colors">
            Features
          </Link>
          <Link href="/about" className="hover:text-gray-700 dark:hover:text-zinc-300 transition-colors">
            About &amp; Wins
          </Link>
          <Link href="/privacy" className="hover:text-gray-700 dark:hover:text-zinc-300 transition-colors">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-gray-700 dark:hover:text-zinc-300 transition-colors">
            Terms
          </Link>
        </nav>
      </div>
    </footer>
  );
}
