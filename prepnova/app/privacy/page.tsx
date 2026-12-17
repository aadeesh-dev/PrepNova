import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/Header";
import { SiteFooter } from "@/components/SiteFooter";
import { AUTHOR } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "PrepNova Privacy Policy — how student data is protected and kept offline-first.",
};

const sections = [
  {
    title: "1. Student-First Privacy",
    content:
      "PrepNova is built for students across India. We collect only the minimum account details needed to save your mock test progress, study schedules, and AI tutor conversations. We never sell student data.",
  },
  {
    title: "2. Local & Offline AI Processing",
    content:
      "When you configure your own local Ollama URL in Settings, your AI tutor and Study Swarm prompts stay completely on your local machine or school network without hitting external cloud AI APIs.",
  },
  {
    title: "3. Security & Account Control",
    content:
      "Passwords are hashed with bcrypt, WebAuthn passkeys are supported, and you can revoke active sessions or permanently delete your account at any time inside Settings.",
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#09090f] text-gray-900 dark:text-white">
      <Header />
      <main className="flex-1 max-w-3xl mx-auto px-6 pt-28 pb-16 space-y-10">
        <div className="space-y-3">
          <h1 className="text-3xl md:text-5xl font-black tracking-tight">Privacy Policy</h1>
          <p className="text-sm text-gray-500 dark:text-zinc-400">
            Built on HackBoiler by {AUTHOR.name}
          </p>
        </div>

        <div className="space-y-8 divide-y divide-gray-200 dark:divide-white/10">
          {sections.map((section, idx) => (
            <div key={idx} className={idx > 0 ? "pt-8 space-y-3" : "space-y-3"}>
              <h2 className="text-lg md:text-xl font-bold">{section.title}</h2>
              <p className="text-sm leading-relaxed text-gray-600 dark:text-zinc-400">
                {section.content}
              </p>
            </div>
          ))}
        </div>

        <div className="pt-8 border-t border-gray-200 dark:border-white/10 text-xs flex items-center justify-between">
          <Link href="/terms" className="hover:underline text-blue-500">
            Terms of Service
          </Link>
          <Link href="/" className="hover:underline text-blue-500">
            Back to Home
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
