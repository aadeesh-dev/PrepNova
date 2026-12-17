import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/Header";
import { SiteFooter } from "@/components/SiteFooter";
import { AUTHOR } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "PrepNova Terms of Service.",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#09090f] text-gray-900 dark:text-white">
      <Header />
      <main className="flex-1 max-w-3xl mx-auto px-6 pt-28 pb-16 space-y-8">
        <div className="border-b border-gray-200 dark:border-white/10 pb-6">
          <p className="text-xs font-semibold tracking-widest uppercase text-blue-500 mb-2">
            Legal
          </p>
          <h1 className="text-4xl font-black tracking-tight mb-2">Terms of Service</h1>
          <p className="text-sm text-gray-500 dark:text-zinc-400">
            PrepNova — Free AI &amp; Offline Exam Preparation Platform
          </p>
        </div>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">1. Free Educational Access</h2>
          <p className="text-sm text-gray-600 dark:text-zinc-400 leading-relaxed">
            PrepNova provides AI-assisted mock tests, study scheduling, offline Ollama integration,
            and educational tools for students at no core charge.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">2. Responsible Use</h2>
          <p className="text-sm text-gray-600 dark:text-zinc-400 leading-relaxed">
            Rank predictions and AI explanations are study aids designed to support preparation and
            should not be treated as official exam authority guarantees.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold">3. Contact</h2>
          <p className="text-sm text-gray-600 dark:text-zinc-400 leading-relaxed">
            Questions? Reach out to {AUTHOR.name} at{" "}
            <a href={`mailto:${AUTHOR.email}`} className="text-blue-500 hover:underline">
              {AUTHOR.email}
            </a>
            .
          </p>
        </section>

        <div className="pt-8 border-t border-gray-200 dark:border-white/10 text-xs flex items-center justify-between">
          <Link href="/" className="hover:underline text-blue-500">
            ← Back to Home
          </Link>
          <Link href="/privacy" className="hover:underline text-blue-500">
            Privacy Policy →
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
