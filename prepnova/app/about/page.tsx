import type { Metadata } from "next";
import Link from "next/link";
import { Header } from "@/components/Header";
import { SiteFooter } from "@/components/SiteFooter";
import { AboutGallery } from "@/components/AboutGalleryDynamic";
import { AUTHOR, GITHUB_URL, HACKBOILER_URL } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "About PrepNova & Aadeesh Jain",
  description:
    "2nd Runner-Up at AI VidyaSetu 1.0 (IIT Delhi). Built by Aadeesh Jain on HackBoiler to bring free education and offline AI systems to rural India.",
};

const stats = [
  { value: "3rd", label: "National · IIT Delhi" },
  { value: "5th", label: "Regional Round" },
  { value: "8h", label: "Hackathon Build" },
  { value: "₹0", label: "Core Student Fee" },
];

const ruralImpact = [
  {
    metric: "68% Rural Gap",
    detail: "Of rural Indian students have never used a computer for learning — yet compete for the exact same JEE/NEET seats.",
  },
  {
    metric: "₹1.5–2 Lakh Saved",
    detail: "Replaces expensive urban coaching fees for families earning under ₹10,000/month with free AI tutoring & unlimited mock tests.",
  },
  {
    metric: "Offline-First NCERT Ollama",
    detail: "Runs local Ollama models tailored for NCERT textbooks so students in rural areas with poor or zero internet still get accurate AI tutoring.",
  },
];

const timeline = [
  {
    year: "March 2024",
    title: "Freelance Software & IoT Engineer",
    body: "Started architecting full-stack web apps and custom IoT hardware. Built a zero-latency smart home ecosystem under ₹2,000 with ESP8266 boards and repurposed a 14-year-old laptop into a 24/7 headless local homelab server with Zero Trust security.",
    icon: "🔌",
  },
  {
    year: "2025",
    title: "Local AI & Hardware Integration",
    body: "Focused on bridging software with physical hardware and running local LLMs inside Next.js applications so powerful AI doesn't depend on expensive cloud subscriptions or constant internet.",
    icon: "⚙️",
  },
  {
    year: "January 2026",
    title: "5th Regional & 3rd National (2nd Runner-Up) at IIT Delhi",
    body: "As team leader & primary full-stack developer of Team B2093SR1 (PM SHRI Kendriya Vidyalaya Barwani), we placed 5th in the Regional round and built PrepNova in just 8 hours — taking the overnight shift until 6 AM and presenting on 2 hours of sleep to secure 2nd Runner-Up (3rd National) at the National AI VidyaSetu 1.0 KVS Hackathon, Technology Innovation Hub of IIT Delhi.",
    icon: "🏆",
  },
  {
    year: "March 2026",
    title: "INSPIRE-MANAK Awardee",
    body: "Selected nationwide by the Department of Science & Technology (DST), Govt. of India, receiving a ₹10,000 innovation grant for building accessible, e-waste-reducing technology.",
    icon: "🏅",
  },
  {
    year: "April 2026",
    title: "Mental Resilience on the Court",
    body: "Secured 6th position in the 55th KVS Regional Sports Meet for U-19 Boys Badminton — building the calm-under-pressure mindset I bring to shipping and debugging live systems.",
    icon: "🏸",
  },
];

const philosophy = [
  {
    icon: "🌾",
    title: "Free Education for Rural India",
    body: "A student's birthplace or family income should never decide whether they can practice for JEE, NEET, or CLAT. Core learning on PrepNova stays free.",
  },
  {
    icon: "🔒",
    title: "Offline-First AI (Ollama)",
    body: "Rural schools and villages face patchy internet. PrepNova pairs cloud Gemini with local Ollama fallback so learning keeps running offline.",
  },
  {
    icon: "♻️",
    title: "Reduce E-Waste (Tech Jugaad)",
    body: "Good software architecture gives older hardware a second life — from 14-year-old laptop servers to ₹5,000 smartphones.",
  },
  {
    icon: "🛡️",
    title: "Production-Grade Foundation",
    body: "Built on HackBoiler: NextAuth v5 + Passkeys, Drizzle ORM + PostgreSQL, rate limiting, and end-to-end TypeScript.",
  },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-white dark:bg-[#09090f] text-gray-900 dark:text-white">
      <Header />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-28 pb-24">
        {/* ── Hero ── */}
        <div className="text-center mb-16 max-w-3xl mx-auto px-2">
          <p className="text-xs font-semibold tracking-widest uppercase text-blue-500 dark:text-blue-400 mb-4">
            Free Education · Offline AI · IIT Delhi Podium
          </p>
          <h1 className="text-5xl sm:text-6xl font-black tracking-tight mb-6 leading-none">
            Hi, I&apos;m{" "}
            <span
              style={{
                background: "linear-gradient(90deg,rgb(59,130,246),rgba(139,92,246,1))",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}
            >
              Aadeesh.
            </span>
          </h1>
          <p className="text-lg text-gray-500 dark:text-zinc-400 leading-relaxed">
            I&apos;m a 16-year-old student builder from Barwani, MP (PM SHRI Kendriya Vidyalaya
            Barwani). As leader of Team B2093SR1, I created{" "}
            <span className="font-semibold text-gray-800 dark:text-zinc-200">PrepNova</span> on{" "}
            <a
              href={HACKBOILER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-blue-500/50 hover:text-blue-500"
            >
              HackBoiler
            </a>{" "}
            to unlock free education and NCERT-grounded offline AI systems for rural India —
            placing{" "}
            <span className="font-semibold text-gray-800 dark:text-zinc-200">
              5th Regional &amp; 3rd National (2nd Runner-Up) at AI VidyaSetu 1.0, IIT Delhi
            </span>
            .
          </p>
        </div>

        {/* ── Stats row ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 mb-20 max-w-5xl mx-auto">
          {stats.map((s, i) => (
            <div
              key={i}
              className="rounded-2xl p-6 text-center bg-white/90 dark:bg-[#0f0f1a]/90 border border-gray-100 dark:border-white/[0.06] shadow-sm dark:shadow-none"
            >
              <div
                className="text-3xl sm:text-4xl font-black mb-1"
                style={{
                  background: "linear-gradient(90deg,rgb(59,130,246),rgba(139,92,246,1))",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  backgroundClip: "text",
                }}
              >
                {s.value}
              </div>
              <div className="text-xs tracking-widest uppercase text-gray-400 dark:text-zinc-600 font-medium">
                {s.label}
              </div>
            </div>
          ))}
        </div>

        {/* ── IIT Delhi Victory Gallery ── */}
        <div className="max-w-5xl mx-auto mb-8 text-center">
          <p className="text-xs font-semibold tracking-widest uppercase text-blue-500 dark:text-blue-400 mb-2">
            AI VidyaSetu 1.0 · IIT Delhi
          </p>
          <h2 className="text-3xl sm:text-4xl font-black mb-3">
            Moments from the National Win
          </h2>
          <p className="text-sm text-gray-500 dark:text-zinc-400 max-w-xl mx-auto">
            Click any photo to expand. From presenting PrepNova overnight at IIT Delhi to speaking
            back at school in Barwani.
          </p>
        </div>
        <div className="max-w-5xl mx-auto">
          <AboutGallery />
        </div>

        {/* ── Why PrepNova Exists ── */}
        <section className="mb-20 max-w-5xl mx-auto">
          <div className="text-center mb-10">
            <p className="text-xs font-semibold tracking-widest uppercase text-blue-500 dark:text-blue-400 mb-2">
              The Mission
            </p>
            <h2 className="text-3xl font-black">Why Offline AI Matters in Rural India</h2>
          </div>
          <div className="grid sm:grid-cols-3 gap-6">
            {ruralImpact.map((item) => (
              <div
                key={item.metric}
                className="rounded-2xl p-6 bg-white/90 dark:bg-[#0f0f1a]/90 border border-gray-100 dark:border-white/[0.06] shadow-sm dark:shadow-none"
              >
                <h3 className="text-lg font-bold mb-2 text-blue-600 dark:text-blue-400">
                  {item.metric}
                </h3>
                <p className="text-sm text-gray-600 dark:text-zinc-400 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* ── Creator Profile ── */}
        <section className="mb-20 max-w-5xl mx-auto rounded-2xl p-8 sm:p-10 bg-white/90 dark:bg-[#0f0f1a]/90 border border-gray-100 dark:border-white/[0.06] shadow-sm dark:shadow-none">
          <div className="flex flex-col sm:flex-row gap-6 items-start">
            <div
              className="w-16 h-16 rounded-2xl flex-shrink-0 flex items-center justify-center text-white text-2xl font-black shadow-lg"
              style={{
                background: "linear-gradient(135deg,rgb(59,130,246),rgba(139,92,246,1))",
              }}
            >
              A
            </div>
            <div>
              <p className="text-xs font-semibold tracking-widest uppercase text-blue-500 dark:text-blue-400 mb-2">
                Creator &amp; Lead Engineer
              </p>
              <h2 className="text-2xl font-black mb-3">{AUTHOR.name}</h2>
              <p className="text-gray-600 dark:text-zinc-400 leading-relaxed mb-6">
                I&apos;m a Class 12 student and full-stack software &amp; IoT engineer from Barwani,
                Madhya Pradesh ({AUTHOR.school}). I specialize in offline-first, privacy-centric
                architectures that work without reliable internet — from local AI tutoring in
                PrepNova to repurposing legacy hardware and building HackBoiler so others can ship
                fast.
              </p>
              <div className="flex flex-wrap gap-3">
                <a
                  href={AUTHOR.github}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold bg-gray-900 dark:bg-white text-white dark:text-gray-900 hover:opacity-90 transition-opacity"
                >
                  GitHub (@aadeesh-dev)
                </a>
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold border border-gray-200 dark:border-white/10 text-gray-700 dark:text-zinc-300 hover:border-blue-400 transition-colors"
                >
                  PrepNova Repo
                </a>
                <a
                  href={HACKBOILER_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold border border-gray-200 dark:border-white/10 text-gray-700 dark:text-zinc-300 hover:border-blue-400 transition-colors"
                >
                  HackBoiler Base
                </a>
                <a
                  href={`mailto:${AUTHOR.email}`}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold border border-gray-200 dark:border-white/10 text-gray-700 dark:text-zinc-300 hover:border-blue-400 transition-colors"
                >
                  {AUTHOR.email}
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* ── Journey Timeline ── */}
        <section className="mb-20 max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <p className="text-xs font-semibold tracking-widest uppercase text-blue-500 dark:text-blue-400 mb-2">
              Journey
            </p>
            <h2 className="text-3xl font-black">Milestones &amp; Achievements</h2>
          </div>
          <div className="space-y-6">
            {timeline.map((item) => (
              <div
                key={item.year + item.title}
                className="flex gap-4 sm:gap-6 rounded-2xl p-6 bg-white/90 dark:bg-[#0f0f1a]/90 border border-gray-100 dark:border-white/[0.06] shadow-sm dark:shadow-none"
              >
                <div className="text-3xl flex-shrink-0">{item.icon}</div>
                <div>
                  <p className="text-xs font-mono text-blue-500 dark:text-blue-400 mb-1">
                    {item.year}
                  </p>
                  <h3 className="text-lg font-bold mb-2">{item.title}</h3>
                  <p className="text-sm text-gray-600 dark:text-zinc-400 leading-relaxed">
                    {item.body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Philosophy ── */}
        <section className="max-w-5xl mx-auto mb-16">
          <div className="text-center mb-10">
            <p className="text-xs font-semibold tracking-widest uppercase text-blue-500 dark:text-blue-400 mb-2">
              Principles
            </p>
            <h2 className="text-3xl font-black">How We Build</h2>
          </div>
          <div className="grid sm:grid-cols-2 gap-6">
            {philosophy.map((p) => (
              <div
                key={p.title}
                className="rounded-2xl p-6 bg-white/90 dark:bg-[#0f0f1a]/90 border border-gray-100 dark:border-white/[0.06] shadow-sm dark:shadow-none"
              >
                <div className="text-2xl mb-3">{p.icon}</div>
                <h3 className="text-base font-bold mb-2">{p.title}</h3>
                <p className="text-sm text-gray-600 dark:text-zinc-400 leading-relaxed">
                  {p.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        <div className="text-center">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 px-8 py-3.5 rounded-full font-bold text-white text-sm"
            style={{
              background: "linear-gradient(90deg, rgb(var(--accent-rgb)), rgba(139,92,246,1))",
            }}
          >
            Launch PrepNova Dashboard →
          </Link>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
