"use client";

import { useRef, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  LazyMotion,
  domAnimation,
  m,
  useInView,
  useMotionValue,
  animate,
} from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import {
  Sparkles,
  WifiOff,
  CheckCircle2,
  XCircle,
  Calendar,
  BookOpen,
  Bot,
  Trophy,
  Clock,
  ArrowRight,
  Compass,
  Hand,
} from "lucide-react";
import { APP_VERSION_LABEL, AUTHOR, HACKBOILER_URL } from "@/lib/site-config";

const MorphSection = dynamic(
  () => import("./sections/MorphSection").then((mod) => ({ default: mod.MorphSection })),
  { ssr: false, loading: () => <div style={{ minHeight: 420 }} /> }
);
const WaveStrip = dynamic(
  () => import("./sections/WaveStrip").then((mod) => ({ default: mod.WaveStrip })),
  { ssr: false, loading: () => <div style={{ minHeight: 300 }} /> }
);

const FLOATING_FORMULAS = [
  { label: "Φ = q / ε₀", top: "14%", left: "6%", delay: 0 },
  { label: "NCERT Ollama", top: "20%", right: "7%", delay: 0.4 },
  { label: "∫ eˣ dx = eˣ + C", bottom: "22%", left: "5%", delay: 0.8 },
  { label: "JEE · NEET · CLAT", bottom: "16%", right: "6%", delay: 1.2 },
];

const MINI_QUIZ_OPTIONS = [
  { id: "A", text: "N·m² / C", correct: true },
  { id: "B", text: "N / C", correct: false },
  { id: "C", text: "J·m / C", correct: false },
  { id: "D", text: "C / m²", correct: false },
];

function useTypewriter(words: string[], speed = 75, pause = 2200) {
  const [disp, setDisp] = useState("");
  const [wi, setWi] = useState(0);
  const [ci, setCi] = useState(0);
  const [del, setDel] = useState(false);

  useEffect(() => {
    const w = words[wi];
    let pauseTimer: ReturnType<typeof setTimeout> | undefined;
    const id = setTimeout(() => {
      if (!del) {
        setDisp(w.slice(0, ci + 1));
        if (ci + 1 === w.length) {
          pauseTimer = setTimeout(() => setDel(true), pause);
        } else {
          setCi((c) => c + 1);
        }
      } else {
        setDisp(w.slice(0, ci - 1));
        if (ci - 1 === 0) {
          setDel(false);
          setWi((i) => (i + 1) % words.length);
          setCi(0);
        } else {
          setCi((c) => c - 1);
        }
      }
    }, del ? speed / 2 : speed);

    return () => {
      clearTimeout(id);
      if (pauseTimer) clearTimeout(pauseTimer);
    };
  }, [ci, del, wi, words, speed, pause]);

  return disp;
}

function AnimatedCounter({ to, suffix = "", prefix = "" }: { to: number; suffix?: string; prefix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true });
  const count = useMotionValue(0);
  useEffect(() => {
    if (!inView) return;
    const c = animate(count, to, {
      duration: 1.5,
      ease: "easeOut",
      onUpdate: (v) => {
        if (ref.current) ref.current.textContent = prefix + Math.round(v) + suffix;
      },
    });
    return c.stop;
  }, [inView, to, suffix, prefix, count]);
  return (
    <span ref={ref}>
      {prefix}0{suffix}
    </span>
  );
}

function Fade({
  children,
  className = "",
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  return (
    <m.div
      ref={ref}
      initial={{ opacity: 0, y: 24 }}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1], delay }}
      className={className}
    >
      {children}
    </m.div>
  );
}

function HeroInteractivePreview() {
  const [tab, setTab] = useState<"quiz" | "offline" | "ecosystem">("quiz");
  const [picked, setPicked] = useState<string | null>("A");

  const pickedOption = MINI_QUIZ_OPTIONS.find((o) => o.id === picked);

  return (
    <div className="relative rounded-3xl p-5 sm:p-6 bg-white/95 dark:bg-[#0f101d]/95 border border-gray-200/90 dark:border-white/[0.10] shadow-2xl dark:shadow-blue-950/30 backdrop-blur-xl">
      {/* Window bar */}
      <div className="flex items-center justify-between gap-3 pb-4 mb-4 border-b border-gray-100 dark:border-white/[0.07]">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
          <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
          <span className="ml-2 text-xs font-semibold text-gray-500 dark:text-zinc-400">
            PrepNova Live Preview
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/25">
          <WifiOff className="w-3 h-3" />
          Offline Ready
        </span>
      </div>

      {/* Interactive mode switcher */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-gray-100 dark:bg-white/[0.05] mb-5">
        <button
          type="button"
          onClick={() => setTab("quiz")}
          className={`py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            tab === "quiz"
              ? "bg-white dark:bg-white/[0.14] text-gray-900 dark:text-white shadow-sm"
              : "text-gray-500 dark:text-zinc-400 hover:text-gray-800 dark:hover:text-zinc-200"
          }`}
        >
          ♾️ Mock Quiz
        </button>
        <button
          type="button"
          onClick={() => setTab("offline")}
          className={`py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            tab === "offline"
              ? "bg-white dark:bg-white/[0.14] text-gray-900 dark:text-white shadow-sm"
              : "text-gray-500 dark:text-zinc-400 hover:text-gray-800 dark:hover:text-zinc-200"
          }`}
        >
          🧠 NCERT AI
        </button>
        <button
          type="button"
          onClick={() => setTab("ecosystem")}
          className={`py-2 px-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            tab === "ecosystem"
              ? "bg-white dark:bg-white/[0.14] text-gray-900 dark:text-white shadow-sm"
              : "text-gray-500 dark:text-zinc-400 hover:text-gray-800 dark:hover:text-zinc-200"
          }`}
        >
          🔗 Connected AI
        </button>
      </div>

      {tab === "quiz" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-blue-600 dark:text-blue-400">
              JEE Mains · Electrostatics (Try clicking!)
            </span>
            <span className="font-mono text-gray-400 dark:text-zinc-500">NCERT Ch. 1</span>
          </div>
          <p className="text-sm sm:text-base font-semibold text-gray-900 dark:text-white leading-snug">
            Electric flux is defined as <span className="font-mono text-blue-600 dark:text-blue-400">Φ = E · A</span>. What is its SI unit?
          </p>
          <div className="grid grid-cols-2 gap-2.5">
            {MINI_QUIZ_OPTIONS.map((opt) => {
              const isSelected = picked === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPicked(opt.id)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    isSelected
                      ? opt.correct
                        ? "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400 text-emerald-800 dark:text-emerald-200"
                        : "bg-rose-50 dark:bg-rose-500/15 border-rose-400 text-rose-800 dark:text-rose-200"
                      : "bg-gray-50 dark:bg-white/[0.03] border-gray-200 dark:border-white/[0.08] text-gray-700 dark:text-zinc-300 hover:border-blue-400"
                  }`}
                >
                  <span>
                    <span className="opacity-60 mr-1.5">{opt.id}.</span>
                    {opt.text}
                  </span>
                  {isSelected &&
                    (opt.correct ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-500 flex-shrink-0" />
                    ))}
                </button>
              );
            })}
          </div>
          {pickedOption && (
            <div className="rounded-xl p-3 text-xs bg-blue-50/80 dark:bg-blue-500/10 border border-blue-200/70 dark:border-blue-500/20 text-gray-700 dark:text-zinc-300">
              {pickedOption.correct ? (
                <span>
                  <strong>Correct!</strong> Electric field E is N/C and area A is m², so Φ = N·m²/C (also written as V·m).
                </span>
              ) : (
                <span>
                  <strong>Almost!</strong> Multiply unit of E (N/C) by area (m²) → <strong>N·m² / C</strong>.
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {tab === "offline" && (
        <div className="space-y-3.5 text-left">
          <div className="rounded-2xl p-3.5 bg-gray-100 dark:bg-white/[0.05] text-xs sm:text-sm text-gray-800 dark:text-zinc-200">
            <span className="font-bold text-blue-600 dark:text-blue-400 block mb-1">
              Student (No Wi-Fi · Rural Mode):
            </span>
            Explain Gauss&apos;s Law from NCERT Class 12 simply so I remember it for JEE.
          </div>
          <div className="rounded-2xl p-3.5 bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-500/20 text-xs sm:text-sm text-gray-800 dark:text-zinc-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5">
                <Bot className="w-4 h-4" /> Local Ollama (NCERT Model)
              </span>
              <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400">
                0 KB internet used
              </span>
            </div>
            <p className="leading-relaxed text-xs">
              Total electric flux through any closed Gaussian surface equals{" "}
              <code className="px-1.5 py-0.5 rounded bg-white/80 dark:bg-black/40 font-mono">
                q_enclosed / ε₀
              </code>{" "}
              — regardless of the shape! Only charges <em>inside</em> the surface count.
            </p>
          </div>
        </div>
      )}

      {tab === "ecosystem" && (
        <div className="space-y-3 text-left">
          <div className="rounded-2xl p-3 bg-gray-100 dark:bg-white/[0.05] text-xs text-gray-700 dark:text-zinc-300">
            <strong>Prompt:</strong> &ldquo;I&apos;m weak in Thermodynamics. Schedule my revision and find free notes.&rdquo;
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-blue-50 dark:bg-blue-500/10 border border-blue-200/70 dark:border-blue-500/20 text-xs">
              <Calendar className="w-4 h-4 text-blue-500 flex-shrink-0" />
              <span className="text-gray-700 dark:text-zinc-200">
                <strong>Scheduler:</strong> Added &ldquo;Thermodynamics Laws &amp; Carnot Cycle&rdquo; task
              </span>
            </div>
            <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-purple-50 dark:bg-purple-500/10 border border-purple-200/70 dark:border-purple-500/20 text-xs">
              <BookOpen className="w-4 h-4 text-purple-500 flex-shrink-0" />
              <span className="text-gray-700 dark:text-zinc-200">
                <strong>Marketplace:</strong> Matched 3 free NCERT &amp; HC Verma student notes
              </span>
            </div>
            <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/20 text-xs">
              <Sparkles className="w-4 h-4 text-amber-500 flex-shrink-0" />
              <span className="text-gray-700 dark:text-zinc-200">
                <strong>AI Study Swarm:</strong> Ready to generate practice quiz + formula sheet
              </span>
            </div>
          </div>
        </div>
      )}

      <div className="mt-5 pt-4 border-t border-gray-100 dark:border-white/[0.07] flex items-center justify-between text-xs">
        <span className="text-gray-500 dark:text-zinc-400">
          Built in 8h · Team B2093SR1
        </span>
        <Link
          href="/dashboard"
          className="font-bold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
        >
          Open Full Workspace <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}

export function ScrollStory() {
  const [zoomPhoto, setZoomPhoto] = useState<{ src: string; label: string } | null>(null);

  const typed = useTypewriter(
    [
      "Rural India",
      "Offline NCERT AI",
      "JEE & NEET Mock Tests",
      "Zero Coaching Fees",
      "Every Student's Dream",
    ],
    72,
    2000
  );

  const features = [
    {
      href: "/dashboard/chat",
      icon: Bot,
      badge: "Offline-First",
      title: "NCERT Ollama + Gemini Tutor",
      description:
        "Switch seamlessly between Gemini cloud and local Ollama models tuned for NCERT textbooks — complete with KaTeX math, voice, and ASL gesture input.",
      accent: "text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10",
    },
    {
      href: "/dashboard/mock-tests",
      icon: Sparkles,
      badge: "Infinite Practice",
      title: "Adaptive AI Mock Tests",
      description:
        "Generate endless JEE, NEET, CLAT, UPSC, GATE & CAT questions with real-time streaming, explanations, and instant score analytics.",
      accent: "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/10",
    },
    {
      href: "/dashboard/swarm",
      icon: Clock,
      badge: "Interconnected AI",
      title: "AI Study Swarm & Scheduler",
      description:
        "Launch 4 parallel study agents (Concept Explorer, Practice Analyst, Formula Writer & Exam Coach) and push study plans straight to your Scheduler.",
      accent: "text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-500/10",
    },
    {
      href: "/dashboard/marketplace",
      icon: BookOpen,
      badge: "Peer Sharing",
      title: "Student Book & Notes Exchange",
      description:
        "Share free handwritten NCERT notes, question banks, and affordable used textbooks — connected straight to your AI Chatbot recommendations.",
      accent: "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10",
    },
    {
      href: "/dashboard/map",
      icon: Compass,
      badge: "Geo-Discovery",
      title: "Rural Learning Hubs & Exam Map",
      description:
        "Locate nearby Kendriya Vidyalayas, NTA exam centers, public libraries, and offline Wi-Fi study hubs with route planning.",
      accent: "text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-500/10",
    },
    {
      href: "/dashboard/chat",
      icon: Hand,
      badge: "Inclusive Tech",
      title: "Sign-Language & Passkey Access",
      description:
        "MediaPipe in-browser hand gesture accessibility inside AI Chat plus passwordless WebAuthn Passkeys and Google OAuth security.",
      accent: "text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10",
    },
  ];

  const sprintMilestones = [
    {
      step: "01",
      tag: "Regional Qualifier",
      title: "5th Position Regionally",
      body: "Team B2093SR1 (PM SHRI Kendriya Vidyalaya Barwani, Bhopal Region) placed 5th in the Regional round to qualify for nationals.",
    },
    {
      step: "02",
      tag: "8-Hour Hackathon · Until 6 AM",
      title: "The Overnight Build Sprint",
      body: "As team leader and primary full-stack developer, Aadeesh took the overnight shift until 6 AM — letting teammates rest while refining Next.js, Drizzle, PostgreSQL, Ollama & Spline3D.",
    },
    {
      step: "03",
      tag: "National Finale · 2h Sleep",
      title: "Live Jury Demo at IIT Delhi",
      body: "Presented PrepNova to judges at the Technology Innovation Hub of IIT Delhi on just 2 hours of sleep — showing interconnected AI chat + mock tests live.",
    },
    {
      step: "04",
      tag: "National Podium 🥉",
      title: "3rd National (2nd Runner-Up)",
      body: "Secured the 2nd Runner-Up trophy at the National AI VidyaSetu 1.0 KVS Hackathon, proving rural-first offline AI EdTech solves a real national divide.",
    },
  ];

  return (
    <LazyMotion features={domAnimation} strict>
      <div className="relative bg-white dark:bg-[#080910] text-gray-900 dark:text-white overflow-x-hidden">
        {/* ══ LIVELY SPLIT HERO ═══════════════════════════════════════════════ */}
        <section className="relative pt-28 pb-16 sm:pt-32 sm:pb-24 px-4 sm:px-6 overflow-hidden">
          {/* Vibrant Aurora Background */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                "radial-gradient(circle at 15% 20%, rgba(59,130,246,0.14), transparent 42%), radial-gradient(circle at 85% 25%, rgba(16,185,129,0.13), transparent 40%), radial-gradient(circle at 50% 80%, rgba(139,92,246,0.12), transparent 48%)",
            }}
          />

          {/* Subtle academic grid */}
          <div
            className="absolute inset-0 pointer-events-none opacity-[0.04] dark:opacity-[0.06]"
            style={{
              backgroundImage:
                "linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)",
              backgroundSize: "48px 48px",
            }}
          />

          {/* Floating playful academic chips (desktop only) */}
          {FLOATING_FORMULAS.map((chip) => (
            <m.div
              key={chip.label}
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.75, y: [0, -8, 0] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut", delay: chip.delay }}
              className="hidden xl:flex absolute z-0 px-3 py-1 rounded-full text-[11px] font-mono font-semibold bg-white/80 dark:bg-white/[0.04] border border-gray-200/80 dark:border-white/[0.08] text-gray-500 dark:text-zinc-400 shadow-sm pointer-events-none"
              style={{ top: chip.top, bottom: chip.bottom, left: chip.left, right: chip.right }}
            >
              {chip.label}
            </m.div>
          ))}

          <div className="relative z-10 max-w-6xl mx-auto grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-6 text-center lg:text-left">
              <m.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45 }}
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold tracking-wide bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30 mb-6"
              >
                <span>🥉</span>
                <span>5th Regional · 3rd National (2nd Runner-Up) @ IIT Delhi</span>
              </m.div>

              <m.h1
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.08 }}
                className="text-4xl sm:text-5xl xl:text-6xl font-black tracking-tight leading-[1.06] mb-5"
              >
                Free AI Education.{" "}
                <span
                  className="block sm:inline"
                  style={{
                    background:
                      "linear-gradient(90deg, rgb(var(--accent-rgb)), #10b981, #8b5cf6)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                    backgroundClip: "text",
                  }}
                >
                  Even Offline.
                </span>
              </m.h1>

              <div className="text-lg sm:text-xl font-medium text-gray-600 dark:text-zinc-300 mb-4 min-h-[2rem]">
                Unlocking{" "}
                <span className="font-extrabold text-blue-600 dark:text-blue-400 border-r-2 border-blue-500 pr-1">
                  {typed || "Rural India"}
                </span>
              </div>

              <p className="text-sm sm:text-base text-gray-600 dark:text-zinc-400 leading-relaxed max-w-xl mx-auto lg:mx-0 mb-8">
                Born in an intense <strong>8-hour overnight sprint</strong> by{" "}
                <strong>Team B2093SR1 (PM SHRI KV Barwani)</strong>, PrepNova brings{" "}
                <strong>NCERT-powered local Ollama AI</strong>, infinite JEE/NEET/CLAT/UPSC mock tests,
                and an interconnected study ecosystem to students across rural India — at{" "}
                <strong>₹0 cost</strong>.
              </p>

              <div className="flex flex-col sm:flex-row gap-3 justify-center lg:justify-start mb-8">
                <Link
                  href="/dashboard"
                  className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full font-bold text-sm text-white shadow-lg hover:opacity-95 transition-opacity"
                  style={{
                    background:
                      "linear-gradient(90deg, rgb(var(--accent-rgb)), rgba(139,92,246,1))",
                  }}
                >
                  Start Practicing Free
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="#hackathon-story"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full font-bold text-sm text-gray-800 dark:text-zinc-200 bg-white dark:bg-white/[0.06] border border-gray-200 dark:border-white/[0.12] hover:border-blue-400 transition-colors"
                >
                  🏆 8-Hour IIT Delhi Story
                </a>
              </div>

              <div className="grid grid-cols-4 gap-3 pt-5 border-t border-gray-200/70 dark:border-white/[0.08] max-w-md mx-auto lg:mx-0">
                <div>
                  <div className="text-lg sm:text-xl font-black text-gray-900 dark:text-white">
                    <AnimatedCounter to={5} suffix="th" />
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-gray-500 dark:text-zinc-500 font-semibold">
                    Regional
                  </div>
                </div>
                <div>
                  <div className="text-lg sm:text-xl font-black text-blue-600 dark:text-blue-400">
                    <AnimatedCounter to={3} suffix="rd" />
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-gray-500 dark:text-zinc-500 font-semibold">
                    National
                  </div>
                </div>
                <div>
                  <div className="text-lg sm:text-xl font-black text-gray-900 dark:text-white">
                    <AnimatedCounter to={8} suffix="h" />
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-gray-500 dark:text-zinc-500 font-semibold">
                    Sprint Build
                  </div>
                </div>
                <div>
                  <div className="text-lg sm:text-xl font-black text-emerald-600 dark:text-emerald-400">
                    ₹0
                  </div>
                  <div className="text-[10px] uppercase tracking-wider text-gray-500 dark:text-zinc-500 font-semibold">
                    Forever Free
                  </div>
                </div>
              </div>
            </div>

            {/* Right Interactive Live Preview */}
            <m.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.12 }}
              className="lg:col-span-6"
            >
              <HeroInteractivePreview />
            </m.div>
          </div>
        </section>

        {/* ══ RURAL MISSION STATEMENT ═════════════════════════════════════════ */}
        <section className="relative z-10 py-14 px-4 sm:px-6">
          <div className="max-w-5xl mx-auto">
            <Fade>
              <div className="rounded-3xl p-8 sm:p-12 bg-gradient-to-br from-blue-50 via-indigo-50/60 to-emerald-50/70 dark:from-[#0f1326] dark:via-[#111226] dark:to-[#0c1b1d] border border-blue-100 dark:border-white/[0.08]">
                <p className="text-xs font-bold uppercase tracking-widest text-blue-600 dark:text-blue-400 mb-3">
                  Why PrepNova Exists
                </p>
                <p className="text-xl sm:text-3xl font-black leading-snug text-gray-900 dark:text-white mb-6">
                  68% of rural students in India have never used a computer for learning — yet they
                  compete against ₹2 lakh coaching. PrepNova puts{" "}
                  <span className="text-emerald-600 dark:text-emerald-400">
                    free, NCERT-grounded offline AI
                  </span>{" "}
                  on any school PC or smartphone.
                </p>
                <div className="grid sm:grid-cols-3 gap-4 text-xs sm:text-sm">
                  <div className="rounded-2xl p-4 bg-white/80 dark:bg-black/25 border border-white dark:border-white/[0.06]">
                    <span className="font-bold block text-gray-900 dark:text-white mb-1">
                      📡 Works With Weak Wi-Fi
                    </span>
                    <span className="text-gray-600 dark:text-zinc-400">
                      Local Ollama models let villages practice even when broadband cuts out.
                    </span>
                  </div>
                  <div className="rounded-2xl p-4 bg-white/80 dark:bg-black/25 border border-white dark:border-white/[0.06]">
                    <span className="font-bold block text-gray-900 dark:text-white mb-1">
                      ♾️ Endless Tailored Mocks
                    </span>
                    <span className="text-gray-600 dark:text-zinc-400">
                      AI Mock Test engine generates unlimited practice for JEE, NEET, CLAT &amp; UPSC.
                    </span>
                  </div>
                  <div className="rounded-2xl p-4 bg-white/80 dark:bg-black/25 border border-white dark:border-white/[0.06]">
                    <span className="font-bold block text-gray-900 dark:text-white mb-1">
                      🔗 One Connected Brain
                    </span>
                    <span className="text-gray-600 dark:text-zinc-400">
                      Chatbot links straight into Scheduler tasks and Marketplace student notes.
                    </span>
                  </div>
                </div>
              </div>
            </Fade>
          </div>
        </section>

        {/* ══ INTERACTIVE EXAM & OFFLINE ARCHITECTURE EXPLORER ═══════════════ */}
        <MorphSection />

        {/* ══ 8-HOUR HACKATHON BENTO STORY & IIT DELHI PODIUM ════════════════ */}
        <section id="hackathon-story" className="relative z-10 py-20 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto">
            <Fade className="text-center mb-12">
              <div className="inline-flex items-center gap-2 text-xs font-bold tracking-widest uppercase text-amber-600 dark:text-amber-400 mb-3">
                <Trophy className="w-4 h-4" />
                National AI VidyaSetu 1.0 · IIT Delhi TIH
              </div>
              <h2 className="text-3xl sm:text-5xl font-black mb-4">
                Built in{" "}
                <span
                  style={{
                    background: "linear-gradient(90deg, #f59e0b, #ef4444, #8b5cf6)",
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                    backgroundClip: "text",
                  }}
                >
                  8 Hours Overnight.
                </span>{" "}
                Proven at IIT Delhi.
              </h2>
              <p className="text-sm sm:text-base text-gray-600 dark:text-zinc-400 max-w-2xl mx-auto">
                Team <strong>B2093SR1</strong> from <strong>PM SHRI Kendriya Vidyalaya Barwani</strong>{" "}
                went from 5th Regional to standing on the national podium at IIT Delhi.
              </p>
            </Fade>

            <div className="grid lg:grid-cols-12 gap-6 items-start">
              {/* Left: 4 Sprint Cards */}
              <div className="lg:col-span-6 grid sm:grid-cols-2 lg:grid-cols-1 gap-4">
                {sprintMilestones.map((mItem) => (
                  <div
                    key={mItem.step}
                    className="rounded-2xl p-5 bg-white/95 dark:bg-[#0f101d]/95 border border-gray-200/80 dark:border-white/[0.08] shadow-sm hover:border-blue-400/60 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                        {mItem.tag}
                      </span>
                      <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-md bg-gray-100 dark:bg-white/[0.06] text-gray-500 dark:text-zinc-400">
                        #{mItem.step}
                      </span>
                    </div>
                    <h3 className="text-base sm:text-lg font-black text-gray-900 dark:text-white mb-1.5">
                      {mItem.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-gray-600 dark:text-zinc-400 leading-relaxed">
                      {mItem.body}
                    </p>
                  </div>
                ))}
              </div>

              {/* Right: Clickable IIT Delhi Victory Photos + Builder Card */}
              <div className="lg:col-span-6 space-y-5">
                <div className="grid sm:grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() =>
                      setZoomPhoto({
                        src: "/trophy.jpg",
                        label: "🥉 2nd Runner-Up (3rd National) — AI VidyaSetu 1.0 @ IIT Delhi",
                      })
                    }
                    className="group relative rounded-2xl overflow-hidden border border-gray-200/80 dark:border-white/[0.08] shadow-lg text-left cursor-pointer"
                  >
                    <Image
                      src="/trophy.jpg"
                      alt="2nd Runner-Up Trophy at IIT Delhi"
                      width={480}
                      height={360}
                      className="w-full object-cover group-hover:scale-105 transition-transform duration-300"
                      style={{ aspectRatio: "4/3" }}
                    />
                    <div
                      className="absolute bottom-0 inset-x-0 p-3"
                      style={{ background: "linear-gradient(to top, rgba(0,0,0,0.82), transparent)" }}
                    >
                      <p className="text-white text-xs font-bold">
                        🥉 2nd Runner-Up — IIT Delhi
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setZoomPhoto({
                        src: "/certificate.jpg",
                        label: "📜 Certificate of Achievement — Team B2093SR1 (PM SHRI KV Barwani)",
                      })
                    }
                    className="group relative rounded-2xl overflow-hidden border border-gray-200/80 dark:border-white/[0.08] shadow-lg text-left cursor-pointer"
                  >
                    <Image
                      src="/certificate.jpg"
                      alt="Certificate of Achievement at IIT Delhi"
                      width={480}
                      height={360}
                      className="w-full object-cover group-hover:scale-105 transition-transform duration-300"
                      style={{ aspectRatio: "4/3" }}
                    />
                    <div
                      className="absolute bottom-0 inset-x-0 p-3"
                      style={{ background: "linear-gradient(to top, rgba(0,0,0,0.82), transparent)" }}
                    >
                      <p className="text-white text-xs font-bold">
                        📜 Certificate — Senior Category
                      </p>
                    </div>
                  </button>
                </div>

                {/* Builder & Credits Card */}
                <div className="rounded-2xl p-6 bg-white/95 dark:bg-[#0f101d]/95 border border-gray-200/80 dark:border-white/[0.08] shadow-sm">
                  <div className="flex items-start justify-between gap-4 flex-wrap mb-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-widest text-purple-600 dark:text-purple-400">
                        Team Leader &amp; Lead Engineer
                      </p>
                      <h3 className="text-xl font-black text-gray-900 dark:text-white">
                        {AUTHOR.name} · Team B2093SR1
                      </h3>
                    </div>
                    <span className="text-xs font-semibold px-3 py-1 rounded-full bg-purple-50 dark:bg-purple-500/15 text-purple-700 dark:text-purple-300">
                      INSPIRE-MANAK Awardee
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-gray-600 dark:text-zinc-400 leading-relaxed mb-4">
                    Student developer from {AUTHOR.school}. Built on{" "}
                    <a
                      href={HACKBOILER_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline decoration-blue-500/50 hover:text-blue-500 font-semibold"
                    >
                      HackBoiler
                    </a>{" "}
                    to unite Next.js, PostgreSQL, Drizzle ORM, Spline3D, and local Ollama AI for rural
                    empowerment.
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    <Link
                      href="/about"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-gray-900 dark:bg-white text-white dark:text-gray-900 hover:opacity-90"
                    >
                      Full Victory Gallery &amp; Story →
                    </Link>
                    <a
                      href={`mailto:${AUTHOR.email}`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold border border-gray-200 dark:border-white/[0.12] text-gray-700 dark:text-zinc-300 hover:border-blue-400"
                    >
                      {AUTHOR.email}
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ══ INTERCONNECTED ECOSYSTEM GRID ═══════════════════════════════════ */}
        <section className="relative z-10 py-16 px-4 sm:px-6">
          <div className="max-w-6xl mx-auto">
            <Fade className="text-center mb-12">
              <p className="text-xs font-bold tracking-widest uppercase text-blue-600 dark:text-blue-400 mb-2">
                Interconnected Platform
              </p>
              <h2 className="text-3xl sm:text-4xl font-black mb-3">
                Jump Straight Into Any Module
              </h2>
              <p className="text-sm sm:text-base max-w-xl mx-auto text-gray-500 dark:text-zinc-400">
                Every HackBoiler capability transformed for accessible, connected, rural-ready exam
                preparation. Click any module to launch it.
              </p>
            </Fade>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {features.map((f, i) => {
                const Icon = f.icon;
                return (
                  <m.div
                    key={f.title}
                    initial={{ opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-30px" }}
                    transition={{ duration: 0.4, delay: i * 0.05 }}
                    whileHover={{ y: -4 }}
                  >
                    <Link
                      href={f.href}
                      className="group flex flex-col justify-between h-full rounded-2xl p-6 bg-white/95 dark:bg-[#0f101d]/95 border border-gray-200/80 dark:border-white/[0.08] shadow-sm hover:shadow-lg hover:border-blue-400/50 transition-all"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-4">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${f.accent}`}>
                            <Icon className="w-5 h-5" />
                          </div>
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-gray-100 dark:bg-white/[0.06] text-gray-600 dark:text-zinc-300">
                            {f.badge}
                          </span>
                        </div>
                        <h3 className="font-bold text-base mb-2 text-gray-900 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                          {f.title}
                        </h3>
                        <p className="text-xs sm:text-sm leading-relaxed text-gray-600 dark:text-zinc-400">
                          {f.description}
                        </p>
                      </div>
                      <div className="mt-4 pt-3 border-t border-gray-100 dark:border-white/[0.06] text-xs font-bold text-blue-600 dark:text-blue-400 flex items-center justify-between">
                        <span>Launch Module</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                      </div>
                    </Link>
                  </m.div>
                );
              })}
            </div>
          </div>
        </section>

        <WaveStrip />

        {/* ══ FINAL CTA ═══════════════════════════════════════════════════════ */}
        <section className="relative z-10 py-20 px-4 sm:px-6">
          <div className="max-w-3xl mx-auto text-center">
            <Fade>
              <div className="rounded-3xl px-8 py-14 bg-gradient-to-br from-slate-900 via-[#111735] to-[#1d1138] text-white border border-white/10 shadow-2xl">
                <p className="text-xs font-bold uppercase tracking-widest text-emerald-300 mb-3">
                  Education Without Borders
                </p>
                <h2 className="text-3xl sm:text-5xl font-black mb-4">
                  Ready to Practice Smarter?
                </h2>
                <p className="text-sm sm:text-base mb-8 max-w-lg mx-auto text-zinc-300">
                  Online with Gemini or offline on a school PC with Ollama — launch your free
                  mock tests, AI Study Swarm, and exam roadmap now.
                </p>
                <div className="flex flex-col sm:flex-row gap-3 justify-center">
                  <Link
                    href="/login"
                    className="px-8 py-3.5 rounded-full font-bold text-sm text-slate-950 bg-white hover:opacity-90 transition-opacity"
                  >
                    Sign In &amp; Start Free →
                  </Link>
                  <Link
                    href="/about"
                    className="px-8 py-3.5 rounded-full font-bold text-sm text-white bg-white/10 border border-white/20 hover:bg-white/20 transition-colors"
                  >
                    IIT Delhi Wins &amp; Bio
                  </Link>
                </div>
              </div>
            </Fade>
          </div>
        </section>

        <footer className="relative z-10 py-8 px-6 text-center border-t border-gray-200/70 dark:border-white/[0.06]">
          <p className="text-xs sm:text-sm text-gray-500 dark:text-zinc-500">
            Made with ❤️ by{" "}
            <Link
              href={AUTHOR.github}
              target="_blank"
              className="font-semibold text-gray-700 dark:text-zinc-300 hover:text-blue-500 transition-colors"
            >
              {AUTHOR.name}
            </Link>{" "}
            (
            <a
              href={`mailto:${AUTHOR.email}`}
              className="hover:text-blue-500 transition-colors"
            >
              {AUTHOR.email}
            </a>
            ) · Built on{" "}
            <Link
              href={HACKBOILER_URL}
              target="_blank"
              className="font-semibold text-gray-700 dark:text-zinc-300 hover:text-blue-500 transition-colors"
            >
              HackBoiler
            </Link>{" "}
            · PrepNova {APP_VERSION_LABEL}
          </p>
        </footer>

        {/* Photo zoom lightbox */}
        {zoomPhoto && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={zoomPhoto.label}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
            onClick={() => setZoomPhoto(null)}
          >
            <div
              className="max-w-3xl w-full rounded-2xl overflow-hidden bg-zinc-900 border border-white/15 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <Image
                src={zoomPhoto.src}
                alt={zoomPhoto.label}
                width={1000}
                height={750}
                className="w-full max-h-[75vh] object-contain bg-black"
              />
              <div className="px-5 py-3 flex items-center justify-between gap-4 text-white text-sm">
                <span className="font-semibold">{zoomPhoto.label}</span>
                <button
                  type="button"
                  onClick={() => setZoomPhoto(null)}
                  className="px-3 py-1 rounded-full text-xs font-bold bg-white/10 hover:bg-white/20 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </LazyMotion>
  );
}
