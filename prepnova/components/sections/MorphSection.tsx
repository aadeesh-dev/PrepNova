"use client";

import { useState } from "react";
import Link from "next/link";
import { m } from "framer-motion";
import { WifiOff, Cloud, ArrowRight, BookOpen, Cpu, CheckCircle2 } from "lucide-react";

const EXAMS = [
  {
    id: "jee-mains",
    name: "JEE Mains",
    tag: "Engineering",
    color: "from-blue-500 to-cyan-500",
    subjects: ["Physics", "Chemistry", "Mathematics"],
    sample: "Gauss's Law, Rotational Mechanics, Organic Mechanisms & Calculus drills calibrated to NTA patterns.",
  },
  {
    id: "neet",
    name: "NEET UG",
    tag: "Medical",
    color: "from-emerald-500 to-teal-500",
    subjects: ["Biology (NCERT)", "Physics", "Chemistry"],
    sample: "Line-by-line NCERT Genetics, Human Physiology, and fast assertion-reason practice.",
  },
  {
    id: "clat",
    name: "CLAT",
    tag: "Law",
    color: "from-amber-500 to-orange-500",
    subjects: ["Legal Reasoning", "Logical", "Current Affairs"],
    sample: "Passage-based constitutional reasoning, comprehension speed, and legal principles.",
  },
  {
    id: "upsc-cse",
    name: "UPSC CSE",
    tag: "Civil Services",
    color: "from-violet-500 to-purple-500",
    subjects: ["Polity", "Economy", "History & Geography"],
    sample: "NCERT foundation building, prelims elimination practice, and structured revision plans.",
  },
  {
    id: "gate",
    name: "GATE",
    tag: "Graduate Tech",
    color: "from-rose-500 to-pink-500",
    subjects: ["Algorithms", "OS & DBMS", "Engineering Math"],
    sample: "Conceptual problem sets, virtual numerical drills, and topic mastery heatmaps.",
  },
  {
    id: "cat",
    name: "CAT",
    tag: "Management",
    color: "from-indigo-500 to-blue-600",
    subjects: ["VARC", "DILR", "Quantitative Aptitude"],
    sample: "Timed sets for data interpretation, mental math speed, and reading comprehension.",
  },
];

export function MorphSection() {
  const [selectedExam, setSelectedExam] = useState(EXAMS[0]);
  const [offlineMode, setOfflineMode] = useState(true);

  return (
    <section className="relative z-10 py-16 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto grid lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Interactive Exam Track Explorer */}
        <div className="lg:col-span-7 rounded-3xl p-6 sm:p-8 bg-white/90 dark:bg-[#0f0f1a]/95 border border-gray-200/80 dark:border-white/[0.08] shadow-xl dark:shadow-none backdrop-blur-md flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between flex-wrap gap-2 mb-5">
              <span className="inline-flex items-center gap-2 text-xs font-bold tracking-widest uppercase text-blue-600 dark:text-blue-400">
                <BookOpen className="w-4 h-4" />
                Pick Your Target Exam
              </span>
              <span className="text-xs font-semibold px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/20">
                ₹0 Forever
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-black text-gray-900 dark:text-white mb-5">
              One Ecosystem. Six Major Exams.
            </h2>

            <div className="flex flex-wrap gap-2 mb-6" role="tablist" aria-label="Exam tracks">
              {EXAMS.map((exam) => {
                const active = exam.id === selectedExam.id;
                return (
                  <button
                    key={exam.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedExam(exam)}
                    className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                      active
                        ? `text-white bg-gradient-to-r ${exam.color} shadow-md scale-[1.02]`
                        : "bg-gray-100 dark:bg-white/[0.05] text-gray-600 dark:text-zinc-300 hover:bg-gray-200 dark:hover:bg-white/[0.1]"
                    }`}
                  >
                    {exam.name}
                  </button>
                );
              })}
            </div>

            <m.div
              key={selectedExam.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="rounded-2xl p-5 bg-gray-50 dark:bg-white/[0.03] border border-gray-200/70 dark:border-white/[0.06]"
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <h3 className="text-xl font-black text-gray-900 dark:text-white">
                  {selectedExam.name}
                </h3>
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-white dark:bg-white/[0.06] text-gray-600 dark:text-zinc-300 border border-gray-200 dark:border-white/[0.08]">
                  {selectedExam.tag}
                </span>
              </div>
              <p className="text-sm text-gray-600 dark:text-zinc-400 leading-relaxed mb-4">
                {selectedExam.sample}
              </p>
              <div className="flex flex-wrap gap-2">
                {selectedExam.subjects.map((subj) => (
                  <span
                    key={subj}
                    className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-lg bg-white dark:bg-black/40 border border-gray-200/80 dark:border-white/[0.07] text-gray-700 dark:text-zinc-300"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-500" />
                    {subj}
                  </span>
                ))}
              </div>
            </m.div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-gray-100 dark:border-white/[0.06]">
            <p className="text-xs text-gray-500 dark:text-zinc-400">
              Endless AI-generated practice with instant step-by-step explanations
            </p>
            <Link
              href={`/dashboard/mock-tests/${selectedExam.id}/mock`}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-bold text-white bg-gray-900 dark:bg-white dark:text-gray-900 hover:opacity-90 transition-opacity"
            >
              Launch {selectedExam.name} Mock
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        {/* Right: Interactive Offline Ollama vs Cloud Gemini Switcher */}
        <div className="lg:col-span-5 rounded-3xl p-6 sm:p-8 bg-gradient-to-br from-slate-900 via-[#11152b] to-[#1a1033] text-white border border-white/10 shadow-xl flex flex-col justify-between relative overflow-hidden">
          <div
            className="absolute -top-24 -right-24 w-64 h-64 rounded-full blur-3xl pointer-events-none opacity-40"
            style={{
              background: offlineMode
                ? "radial-gradient(circle, rgba(16,185,129,0.7), transparent 70%)"
                : "radial-gradient(circle, rgba(59,130,246,0.7), transparent 70%)",
            }}
          />

          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2 mb-4">
              <span className="inline-flex items-center gap-2 text-xs font-bold tracking-widest uppercase text-emerald-300">
                <Cpu className="w-4 h-4" />
                Rural Connectivity Shield
              </span>
              <span
                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                  offlineMode
                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/30"
                    : "bg-blue-500/20 text-blue-300 border-blue-400/30"
                }`}
              >
                {offlineMode ? "● Offline Active" : "● Cloud Active"}
              </span>
            </div>

            <h2 className="text-2xl sm:text-3xl font-black mb-2">
              {offlineMode ? "Local NCERT Ollama" : "Cloud Gemini Hybrid"}
            </h2>
            <p className="text-sm text-zinc-300 leading-relaxed mb-6">
              {offlineMode
                ? "Zero Wi-Fi? PrepNova routes questions to your local Ollama instance trained on NCERT concepts — right on a school PC or village homelab."
                : "When broadband is available, PrepNova uses Gemini 2.5 Flash for ultra-fast multi-agent Study Swarms and deep mock-test analytics."}
            </p>

            {/* Interactive Mode Toggle */}
            <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-black/40 border border-white/10 mb-6">
              <button
                type="button"
                onClick={() => setOfflineMode(true)}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  offlineMode
                    ? "bg-emerald-500 text-slate-950 shadow-lg"
                    : "text-zinc-300 hover:text-white"
                }`}
              >
                <WifiOff className="w-3.5 h-3.5" />
                Offline Ollama
              </button>
              <button
                type="button"
                onClick={() => setOfflineMode(false)}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  !offlineMode
                    ? "bg-blue-500 text-white shadow-lg"
                    : "text-zinc-300 hover:text-white"
                }`}
              >
                <Cloud className="w-3.5 h-3.5" />
                Cloud Gemini
              </button>
            </div>

            <div className="rounded-2xl p-4 bg-black/35 border border-white/10 font-mono text-xs space-y-2">
              <div className="flex justify-between text-zinc-400">
                <span>endpoint</span>
                <span className="text-emerald-300">
                  {offlineMode ? "http://localhost:11434" : "generativelanguage.googleapis.com"}
                </span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>knowledge</span>
                <span className="text-white">
                  {offlineMode ? "NCERT Physics / Chem / Bio" : "Full Exam Corpus + Swarm"}
                </span>
              </div>
              <div className="flex justify-between text-zinc-400">
                <span>internet required</span>
                <span className={offlineMode ? "text-emerald-300 font-bold" : "text-blue-300"}>
                  {offlineMode ? "No (100% Local)" : "Yes (Auto-falls back offline)"}
                </span>
              </div>
            </div>
          </div>

          <div className="relative z-10 mt-6 flex items-center justify-between gap-3 pt-4 border-t border-white/10">
            <Link
              href="/dashboard/settings/preferences"
              className="text-xs font-semibold text-emerald-300 hover:underline"
            >
              Configure Ollama URL →
            </Link>
            <Link
              href="/dashboard/chat"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold bg-white text-slate-900 hover:opacity-90 transition-opacity"
            >
              Open AI Tutor
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
