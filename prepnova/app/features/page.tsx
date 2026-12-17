import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/Header";
import { SiteFooter } from "@/components/SiteFooter";
import { HACKBOILER_URL } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Features",
  description:
    "Explore PrepNova features built on HackBoiler: Hybrid Gemini + Offline Ollama AI Tutor, AI Study Swarm, Adaptive Mock Tests, Rank Predictor, ASL Accessibility, Learning Hubs Map, and Book Exchange.",
};

const categories = [
  {
    label: "Offline & Hybrid AI Learning",
    color: "from-blue-500 to-violet-500",
    features: [
      {
        icon: "🤖",
        title: "Hybrid AI Tutor (Gemini + Offline Ollama)",
        badge: "Offline-First",
        body: "24/7 doubt solving with automatic fallback to your local Ollama instance when internet drops — plus KaTeX math rendering, voice input/output, and chat folders.",
      },
      {
        icon: "🐝",
        title: "AI Study Swarm",
        badge: "Multi-Agent",
        body: "Enter any chapter or exam topic and launch parallel AI agents: Concept Explainer, Practice Quizzer, Formula Sheet Maker & Revision Planner.",
      },
      {
        icon: "👁️",
        title: "ASL & Hand Gesture Accessibility",
        badge: "MediaPipe",
        body: "Real-time in-browser hand tracking and sign-language input using MediaPipe Hands so every learner can interact without barriers.",
      },
    ],
  },
  {
    label: "Exam Preparation & Analytics",
    color: "from-purple-500 to-pink-500",
    features: [
      {
        icon: "📝",
        title: "AI Mock Tests & Exam Catalog",
        badge: "JEE · NEET · CLAT",
        body: "Unlimited personalized practice tests tailored to weak areas, instant answer evaluation, and detailed step-by-step explanations.",
      },
      {
        icon: "📈",
        title: "Smart Rank Predictor & Progress",
        badge: "Analytics",
        body: "Track accuracy, speed, consistency, and subject mastery with visual dashboards and realistic exam rank projections.",
      },
      {
        icon: "📅",
        title: "Study Scheduler & Exam Timelines",
        badge: "Daily Planner",
        body: "Smart study task scheduling, priority tracking, and exam date countdowns in one place.",
      },
    ],
  },
  {
    label: "Community, Access & Security (From HackBoiler)",
    color: "from-emerald-500 to-teal-500",
    features: [
      {
        icon: "🗺️",
        title: "Rural Learning Hubs & Exam Centers Map",
        badge: "MapLibre + OSRM",
        body: "Interactive map showing Kendriya Vidyalayas, exam centers, public libraries, and rural community study hubs with route optimization.",
      },
      {
        icon: "📚",
        title: "Student Book & Notes Exchange",
        badge: "Marketplace",
        body: "Share or find free and low-cost textbooks, handwritten notes, and study kits with cart, wishlist, and order tracking.",
      },
      {
        icon: "🔐",
        title: "Auth, Passkeys & Offline URL Settings",
        badge: "NextAuth v5",
        body: "Google/GitHub OAuth, email/password, biometric WebAuthn passkeys, session auditing, accent colors, and custom Ollama URL testing.",
      },
    ],
  },
];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-white dark:bg-[#09090f] text-gray-900 dark:text-white">
      <Header />

      <main className="max-w-5xl mx-auto px-6 pt-28 pb-24">
        <div className="text-center mb-16">
          <p className="text-xs font-semibold tracking-widest uppercase text-blue-500 dark:text-blue-400 mb-4">
            Built on HackBoiler · Adapted for Education
          </p>
          <h1 className="text-5xl sm:text-6xl font-black tracking-tight mb-6">
            Free Tools for{" "}
            <span
              style={{
                background: "linear-gradient(90deg,rgb(59,130,246),rgba(139,92,246,1))",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}
            >
              Every Learner.
            </span>
          </h1>
          <p className="text-lg text-gray-500 dark:text-zinc-400 max-w-2xl mx-auto leading-relaxed">
            PrepNova pairs HackBoiler&apos;s production architecture with offline-capable AI so
            students in rural India get world-class exam preparation at zero coaching cost.
          </p>
        </div>

        <div className="space-y-16">
          {categories.map((cat) => (
            <section key={cat.label}>
              <div className="flex items-center gap-3 mb-6">
                <div className={`h-1 w-8 rounded-full bg-gradient-to-r ${cat.color}`} />
                <p className="text-xs font-semibold tracking-widest uppercase text-gray-400 dark:text-zinc-600">
                  {cat.label}
                </p>
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {cat.features.map((f) => (
                  <div
                    key={f.title}
                    className="group rounded-2xl p-6 bg-white/90 dark:bg-[#0f0f1a]/90 border border-gray-100 dark:border-white/[0.06] shadow-sm hover:shadow-md dark:shadow-none hover:-translate-y-1 transition-all duration-200"
                  >
                    <div className="text-3xl mb-3">{f.icon}</div>
                    <div className="flex items-start gap-2 mb-2 flex-wrap">
                      <h3 className="font-bold text-base text-gray-900 dark:text-white">
                        {f.title}
                      </h3>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-500/20 whitespace-nowrap">
                        {f.badge}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-gray-500 dark:text-zinc-500">
                      {f.body}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>

        <div className="mt-20 rounded-2xl p-10 text-center bg-white/90 dark:bg-[#0f0f1a]/90 border border-gray-100 dark:border-white/[0.06] shadow-sm dark:shadow-none">
          <h2 className="text-3xl font-black mb-3">Ready to start practicing?</h2>
          <p className="text-gray-500 dark:text-zinc-500 mb-7 max-w-md mx-auto text-sm">
            Sign in with Google, Passkey, or email — or configure your local Ollama server in
            Settings for offline classrooms.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/login"
              className="px-8 py-3.5 rounded-full font-bold text-white text-sm"
              style={{
                background: "linear-gradient(90deg, rgb(var(--accent-rgb)), rgba(139,92,246,1))",
              }}
            >
              Sign In Free →
            </Link>
            <a
              href={HACKBOILER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-8 py-3.5 rounded-full font-bold text-sm text-gray-700 dark:text-zinc-300 bg-gray-100 dark:bg-white/[0.04] border border-gray-200 dark:border-white/[0.07] hover:border-blue-400 transition-colors"
            >
              Explore HackBoiler Base
            </a>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
