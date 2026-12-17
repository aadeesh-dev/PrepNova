"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Brain,
  TrendingUp,
  Calendar,
  Target,
  Loader2,
  Sparkles,
  WifiOff,
  Trophy,
} from "lucide-react";

interface DashboardStats {
  totalQuestions: number;
  correctAnswers: number;
  accuracy: number;
  weeklyQuestions: number;
  studyStreak: number;
  examsRegistered: number;
  recentTests: {
    exam: string;
    score: number;
    date: string;
  }[];
}

const FEATURES = [
  {
    href: "/dashboard/mock-tests",
    icon: "📝",
    title: "AI Mock Tests",
    description: "Unlimited adaptive tests for JEE, NEET, CLAT, UPSC & Boards — online or offline.",
    gradient: "from-blue-500/20 to-indigo-500/20",
    border: "border-blue-500/30",
    badge: "Adaptive AI",
    badgeColor: "bg-blue-100/90 text-blue-700 border border-blue-200/80 dark:bg-blue-500/20 dark:text-blue-300 dark:border-blue-500/30",
  },
  {
    href: "/dashboard/chat",
    icon: "💬",
    title: "AI Tutor Chat",
    description: "24/7 doubts with KaTeX math, Voice, ASL hand accessibility & offline Ollama fallback.",
    gradient: "from-purple-500/20 to-violet-500/20",
    border: "border-purple-500/30",
    badge: "Gemini + Ollama",
    badgeColor: "bg-purple-100/90 text-purple-700 border border-purple-200/80 dark:bg-purple-500/20 dark:text-purple-300 dark:border-purple-500/30",
  },
  {
    href: "/dashboard/swarm",
    icon: "🐝",
    title: "AI Study Swarm",
    description: "4 parallel study agents build concepts, solved numericals, notes & revision plans.",
    gradient: "from-amber-500/20 to-orange-500/20",
    border: "border-amber-500/30",
    badge: "Multi-agent",
    badgeColor: "bg-amber-100/90 text-amber-800 border border-amber-200/80 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/30",
  },
  {
    href: "/dashboard/predictor",
    icon: "📈",
    title: "AI Rank Predictor",
    description: "Estimate realistic JEE/NEET ranks from your accuracy, speed & topic mastery.",
    gradient: "from-emerald-500/20 to-teal-500/20",
    border: "border-emerald-500/30",
    badge: "Analytics",
    badgeColor: "bg-emerald-100/90 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/30",
  },
  {
    href: "/dashboard/map",
    icon: "🗺️",
    title: "Learning Hubs Map",
    description: "Find Kendriya Vidyalayas, rural offline hubs, free libraries & NTA exam center routes.",
    gradient: "from-cyan-500/20 to-sky-500/20",
    border: "border-cyan-500/30",
    badge: "Rural Access",
    badgeColor: "bg-cyan-100/90 text-cyan-800 border border-cyan-200/80 dark:bg-cyan-500/20 dark:text-cyan-300 dark:border-cyan-500/30",
  },
  {
    href: "/dashboard/marketplace",
    icon: "📚",
    title: "Book & Notes Exchange",
    description: "Browse free & affordable NCERT textbooks, PYQ banks, notes & study kits.",
    gradient: "from-pink-500/20 to-rose-500/20",
    border: "border-pink-500/30",
    badge: "Community",
    badgeColor: "bg-pink-100/90 text-pink-700 border border-pink-200/80 dark:bg-pink-500/20 dark:text-pink-300 dark:border-pink-500/30",
  },
];

const QUICK_LINKS = [
  { href: "/dashboard/mock-tests", label: "Start Mock Test", icon: "✦" },
  { href: "/dashboard/chat", label: "Ask AI Tutor", icon: "◈" },
  { href: "/dashboard/swarm", label: "Study Swarm", icon: "⚡" },
  { href: "/dashboard/exams", label: "Exam Catalog", icon: "📘" },
  { href: "/dashboard/scheduler", label: "Study Plan", icon: "⊞" },
  { href: "/dashboard/settings/preferences", label: "Offline Ollama", icon: "⊙" },
];

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [userName, setUserName] = useState<string>("");

  const fetchDashboardStats = async () => {
    try {
      const response = await fetch("/api/dashboard/stats");
      if (!response.ok) return;
      const contentType = response.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) return;
      const data = await response.json();
      if (data.success) setStats(data.data);
    } catch (error) {
      console.error("Error fetching dashboard stats:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const nameElement = document.querySelector("[data-user-name]");
    if (nameElement) {
      const nameVal = nameElement.getAttribute("data-user-name") || "";
      queueMicrotask(() => setUserName(nameVal));
    }
    const id = setTimeout(() => {
      void fetchDashboardStats();
    }, 0);
    return () => clearTimeout(id);
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <Loader2 className="h-10 w-10 animate-spin text-blue-600 mx-auto mb-3" />
          <p className="text-sm text-gray-500 dark:text-gray-400">Loading your study hub...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      {/* ── Unified PrepNova Hero / Greeting ── */}
      <div className="relative overflow-hidden rounded-3xl p-7 sm:p-9 bg-gradient-to-br from-blue-50 via-indigo-50/70 to-emerald-50/70 dark:from-[#0f1326] dark:via-[#111226] dark:to-[#0c1b1d] border border-blue-200/70 dark:border-white/[0.09] shadow-lg dark:shadow-none">
        <div
          className="pointer-events-none absolute -top-20 -right-20 h-64 w-64 rounded-full blur-3xl opacity-35"
          style={{ background: "radial-gradient(circle, rgba(16,185,129,0.5), transparent 70%)" }}
        />
        <div
          className="pointer-events-none absolute -bottom-24 left-1/4 h-56 w-72 rounded-full blur-3xl opacity-30"
          style={{ background: "radial-gradient(circle, rgb(var(--accent-rgb)), transparent 70%)" }}
        />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-5">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest px-3 py-1 rounded-full bg-white/80 dark:bg-white/[0.06] border border-blue-200/70 dark:border-white/[0.1] text-blue-700 dark:text-blue-300 mb-3">
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              5th Regional · 3rd National (2nd Runner-Up) @ IIT Delhi
            </p>
            <h1 className="text-3xl sm:text-4xl font-black leading-tight text-gray-900 dark:text-white">
              Welcome back{userName ? `, ${userName}` : ""}!{" "}
              <span
                style={{
                  background: "linear-gradient(90deg, rgb(var(--accent-rgb)), #10b981, #8b5cf6)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  backgroundClip: "text",
                }}
              >
                Let&apos;s learn.
              </span>
            </h1>
            <p className="mt-2 text-sm sm:text-base text-gray-600 dark:text-zinc-300 max-w-xl">
              Free AI-powered &amp; offline-ready exam preparation — practice mock tests, launch a
              multi-agent Study Swarm, or connect local NCERT Ollama for zero-internet study.
            </p>
          </div>

          <Link
            href="/dashboard/settings/preferences"
            className="flex-shrink-0 self-start sm:self-end flex items-center gap-3 rounded-2xl bg-white/90 dark:bg-[#0b0c16]/85 hover:border-emerald-400/70 transition-colors backdrop-blur-md border border-gray-200/80 dark:border-white/[0.12] px-4 py-3 shadow-sm"
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 flex items-center justify-center">
              <WifiOff className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div>
              <p className="text-[11px] text-gray-500 dark:text-zinc-400 font-semibold uppercase tracking-wide">
                Offline AI
              </p>
              <p className="text-sm font-bold leading-tight text-gray-900 dark:text-white">
                Configure Ollama →
              </p>
            </div>
          </Link>
        </div>
      </div>

      {/* ── Quick Links ── */}
      <div className="flex flex-wrap gap-2">
        {QUICK_LINKS.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="flex items-center gap-2 rounded-xl border border-gray-200/80 dark:border-white/[0.08] bg-white/95 dark:bg-[#0f101d]/95 px-4 py-2 text-sm font-semibold text-gray-700 dark:text-zinc-200 transition-all hover:border-[rgb(var(--accent-rgb))] hover:text-[rgb(var(--accent-rgb))] hover:shadow-sm hover:-translate-y-0.5"
          >
            <span className="text-xs opacity-70">{link.icon}</span>
            {link.label}
          </Link>
        ))}
      </div>

      {/* ── Live Study Stats ── */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-gray-200/80 dark:border-white/[0.08] bg-white/95 dark:bg-[#0f101d]/95 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500 dark:text-zinc-400">Exams Active</p>
              <p className="mt-1.5 text-3xl font-bold text-gray-900 dark:text-white">
                {stats?.examsRegistered || 0}
              </p>
            </div>
            <div className="rounded-xl bg-blue-100 dark:bg-blue-500/15 p-3">
              <BookOpen className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            </div>
          </div>
          <p className="mt-3 text-xs text-gray-500 dark:text-zinc-400">
            {stats && stats.examsRegistered > 0 ? "Target exams tracked" : "Explore Exam Catalog"}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200/80 dark:border-white/[0.08] bg-white/95 dark:bg-[#0f101d]/95 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500 dark:text-zinc-400">Questions Solved</p>
              <p className="mt-1.5 text-3xl font-bold text-gray-900 dark:text-white">
                {stats?.totalQuestions.toLocaleString() || 0}
              </p>
            </div>
            <div className="rounded-xl bg-purple-100 dark:bg-purple-500/15 p-3">
              <Brain className="h-5 w-5 text-purple-600 dark:text-purple-400" />
            </div>
          </div>
          <p className="mt-3 text-xs text-emerald-600 dark:text-emerald-400">
            {stats && stats.weeklyQuestions > 0 ? `+${stats.weeklyQuestions} this week` : "Start a mock test"}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200/80 dark:border-white/[0.08] bg-white/95 dark:bg-[#0f101d]/95 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500 dark:text-zinc-400">Accuracy</p>
              <p className="mt-1.5 text-3xl font-bold text-gray-900 dark:text-white">
                {stats?.accuracy || 0}%
              </p>
            </div>
            <div className="rounded-xl bg-green-100 dark:bg-emerald-500/15 p-3">
              <Target className="h-5 w-5 text-green-600 dark:text-emerald-400" />
            </div>
          </div>
          <p className="mt-3 text-xs text-gray-500 dark:text-zinc-400">
            {stats && stats.totalQuestions > 0
              ? `${stats.correctAnswers}/${stats.totalQuestions} correct`
              : "Track in My Progress"}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200/80 dark:border-white/[0.08] bg-white/95 dark:bg-[#0f101d]/95 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-gray-500 dark:text-zinc-400">Study Streak</p>
              <p className="mt-1.5 text-3xl font-bold text-gray-900 dark:text-white">
                {stats?.studyStreak || 0}🔥
              </p>
            </div>
            <div className="rounded-xl bg-orange-100 dark:bg-orange-500/15 p-3">
              <Calendar className="h-5 w-5 text-orange-600 dark:text-orange-400" />
            </div>
          </div>
          <p className="mt-3 text-xs text-gray-500 dark:text-zinc-400">
            {stats && stats.studyStreak > 0 ? "Daily consistency active" : "Solve 1 question today!"}
          </p>
        </div>
      </div>

      {/* ── Learning Suite Grid ── */}
      <div>
        <h2 className="text-xs font-bold uppercase tracking-widest text-gray-400 dark:text-zinc-500 mb-4">
          Learning Suite
        </h2>
        <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => (
            <Link
              key={f.href}
              href={f.href}
              className="group relative overflow-hidden rounded-2xl border border-gray-200/80 dark:border-white/[0.08] bg-white/95 dark:bg-[#0f101d]/95 p-5 transition-all hover:shadow-lg hover:border-blue-400/50 hover:-translate-y-0.5"
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <span className="text-3xl">{f.icon}</span>
                <span className={`text-[10px] font-semibold px-2.5 py-0.5 rounded-full ${f.badgeColor}`}>
                  {f.badge}
                </span>
              </div>
              <h3 className="text-base font-bold text-gray-900 dark:text-white mb-1 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                {f.title}
              </h3>
              <p className="text-xs text-gray-600 dark:text-zinc-400 leading-relaxed">
                {f.description}
              </p>
            </Link>
          ))}
        </div>
      </div>

      {/* ── Recent Activity / Quick Footer ── */}
      {stats && stats.recentTests && stats.recentTests.length > 0 && (
        <div className="rounded-2xl border border-gray-200/80 dark:border-white/[0.08] bg-white/95 dark:bg-[#0f101d]/95 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-500" />
              Recent Mock Tests
            </h3>
            <Link href="/dashboard/progress" className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline">
              View Full Progress →
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {stats.recentTests.slice(0, 3).map((t, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-gray-200/70 dark:border-white/[0.07] p-3.5 bg-gray-50/70 dark:bg-black/25"
              >
                <p className="text-sm font-semibold text-gray-900 dark:text-white">{t.exam}</p>
                <p className="text-xl font-bold text-blue-600 dark:text-blue-400 mt-1">{t.score}%</p>
                <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5">{t.date}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-gray-200/80 dark:border-white/[0.08] bg-white/95 dark:bg-[#0f101d]/95 px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Sparkles className="w-5 h-5 text-blue-500 flex-shrink-0" />
          <p className="text-xs sm:text-sm text-gray-600 dark:text-zinc-300">
            PrepNova is 100% free for rural learners &amp; students across India — Team B2093SR1 (PM SHRI KV Barwani).
          </p>
        </div>
        <Link href="/about" className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap">
          See IIT Delhi Win &amp; Story →
        </Link>
      </div>
    </div>
  );
}
