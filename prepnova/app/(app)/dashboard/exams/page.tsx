import { db } from "@/lib/db";
import { exams } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { BookOpen, Brain, Sparkles, Users, Award, ArrowRight } from "lucide-react";

const EXAM_ICONS: Record<string, { icon: string; gradient: string }> = {
  "jee-mains": { icon: "🎓", gradient: "from-blue-600 to-cyan-500" },
  neet: { icon: "⚕️", gradient: "from-emerald-600 to-teal-500" },
  clat: { icon: "⚖️", gradient: "from-purple-600 to-violet-500" },
  "upsc-cse": { icon: "🏛️", gradient: "from-indigo-600 to-blue-600" },
  cat: { icon: "💼", gradient: "from-orange-500 to-amber-500" },
  gate: { icon: "🔧", gradient: "from-rose-600 to-pink-500" },
};

export default async function ExamsCatalogPage() {
  const examList = await db.query.exams.findMany({
    where: eq(exams.isActive, true),
  });

  return (
    <div className="space-y-8 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-blue-600 dark:text-blue-400 mb-1">
            100% Free Exam Preparation
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-gray-100 tracking-tight">
            Competitive Exam Catalog
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Choose your target exam to launch AI mock tests, study swarms, or rank predictions.
          </p>
        </div>
        <Link
          href="/dashboard/mock-tests"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white shadow-sm hover:opacity-95 transition-opacity self-start"
          style={{
            background:
              "linear-gradient(to right, rgb(var(--accent-rgb)), rgb(var(--accent-lighter-rgb)))",
          }}
        >
          <Brain className="w-4 h-4" />
          All Mock Tests
        </Link>
      </div>

      {examList.length === 0 ? (
        <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-12 text-center">
          <BookOpen className="w-10 h-10 mx-auto mb-3 text-gray-400" />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            No exams seeded yet
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            You can still jump directly into Mock Tests or AI Study Swarm.
          </p>
          <Link
            href="/dashboard/mock-tests"
            className="inline-flex items-center gap-2 mt-4 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700"
          >
            Go to Mock Tests <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {examList.map((exam) => {
            const meta = EXAM_ICONS[exam.id] ?? {
              icon: "📘",
              gradient: "from-blue-600 to-indigo-600",
            };

            return (
              <div
                key={exam.id}
                className="group flex flex-col justify-between rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-6 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-4">
                    <div
                      className={`w-12 h-12 rounded-xl bg-gradient-to-br ${meta.gradient} flex items-center justify-center text-2xl shadow-sm`}
                    >
                      {meta.icon}
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                        {exam.category}
                      </span>
                      <span className="text-[11px] text-gray-500 dark:text-gray-400 font-medium">
                        Difficulty: {exam.difficulty}
                      </span>
                    </div>
                  </div>

                  <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">
                    {exam.name}
                  </h2>
                  <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mt-0.5 mb-3">
                    {exam.fullName}
                  </p>
                  <p className="text-sm text-gray-600 dark:text-gray-300 line-clamp-3 leading-relaxed">
                    {exam.description}
                  </p>

                  {(exam.totalSeats || exam.estimatedApplicants) && (
                    <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-700/70 grid grid-cols-2 gap-3 text-xs">
                      {exam.totalSeats && (
                        <div className="flex items-center gap-1.5 text-gray-600 dark:text-gray-400">
                          <Award className="w-3.5 h-3.5 text-amber-500" />
                          <span>{exam.totalSeats.toLocaleString()} seats</span>
                        </div>
                      )}
                      {exam.estimatedApplicants && (
                        <div className="flex items-center gap-1.5 text-gray-600 dark:text-gray-400">
                          <Users className="w-3.5 h-3.5 text-blue-500" />
                          <span>{(exam.estimatedApplicants / 100000).toFixed(1)}L+ aspirants</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="mt-5 pt-4 border-t border-gray-100 dark:border-gray-700/70 flex gap-2">
                  <Link
                    href={`/dashboard/mock-tests/${exam.id}/mock`}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white transition-opacity hover:opacity-95"
                    style={{
                      background:
                        "linear-gradient(to right, rgb(var(--accent-rgb)), rgb(var(--accent-lighter-rgb)))",
                    }}
                  >
                    <Brain className="w-3.5 h-3.5" />
                    Start Mock Test
                  </Link>
                  <Link
                    href="/dashboard/swarm"
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Study Swarm
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
