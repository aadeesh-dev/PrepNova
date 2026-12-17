import { Suspense } from "react";
import { connection } from "next/server";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { webVitals, users } from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";
import { Activity, CheckCircle2, XCircle } from "lucide-react";

async function PerformanceContent() {
  await connection();
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  // Issue E: Live DB role check — prevents a demoted admin from accessing this page
  // via a still-valid JWT (max-age 30 days). The JWT role is only set at login time,
  // so session.user.role can be stale. This query reads the current authoritative role.
  const liveUser = await db.query.users.findFirst({
    where: eq(users.id, session.user.id),
    columns: { role: true },
  });
  if (liveUser?.role !== "admin") {
    redirect("/dashboard");
  }

  // Fetch recent Web Vitals metrics
  const recentMetrics = await db
    .select()
    .from(webVitals)
    .orderBy(desc(webVitals.createdAt))
    .limit(100);

  // Calculate averages by metric
  const metricAverages = recentMetrics.reduce((acc, metric) => {
    if (!acc[metric.name]) {
      acc[metric.name] = { total: 0, count: 0, good: 0, poor: 0 };
    }
    acc[metric.name].total += parseFloat(metric.value);
    acc[metric.name].count += 1;
    if (metric.rating === "good") acc[metric.name].good += 1;
    if (metric.rating === "poor") acc[metric.name].poor += 1;
    return acc;
  }, {} as Record<string, { total: number; count: number; good: number; poor: number }>);

  const metrics = Object.entries(metricAverages).map(([name, data]) => ({
    name,
    average: (data.total / data.count).toFixed(2),
    goodPercent: ((data.good / data.count) * 100).toFixed(1),
    poorPercent: ((data.poor / data.count) * 100).toFixed(1),
    count: data.count,
  }));

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-gray-100 tracking-tight">
          Performance Monitoring
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
          Real-time Core Web Vitals averages and recent page telemetry.
        </p>
      </div>

      {/* Summary Cards */}
      <section className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500">
          Core Web Vitals Summary
        </h2>

        {metrics.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-10 text-center shadow-sm">
            <Activity className="w-10 h-10 mx-auto mb-3 text-gray-300 dark:text-gray-600" />
            <p className="text-sm font-medium text-gray-900 dark:text-gray-100">
              No metrics recorded yet
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Web Vitals telemetry will appear here as users navigate the app.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {metrics.map((metric) => (
              <div
                key={metric.name}
                className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-5 shadow-sm"
              >
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                    {metric.name}
                  </h3>
                  <span className="text-xs text-gray-400 dark:text-gray-500">
                    {metric.count} samples
                  </span>
                </div>
                <p className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-3">
                  {metric.average}
                  <span className="text-sm font-medium text-gray-400 dark:text-gray-500 ml-1">
                    ms
                  </span>
                </p>
                <div className="flex items-center gap-4 text-xs font-medium">
                  <span className="inline-flex items-center gap-1 text-green-600 dark:text-green-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {metric.goodPercent}% good
                  </span>
                  <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400">
                    <XCircle className="w-3.5 h-3.5" />
                    {metric.poorPercent}% poor
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recent Metrics Table */}
      <section className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-gray-400 dark:text-gray-500">
          Recent Metrics
        </h2>
        <div className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 overflow-hidden shadow-sm">
          {recentMetrics.length === 0 ? (
            <div className="p-8 text-center text-sm text-gray-500 dark:text-gray-400">
              No recent metric events available.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-gray-700/60 border-b border-gray-200 dark:border-gray-700">
                  <tr>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                      Metric
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                      Value
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                      Rating
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                      URL
                    </th>
                    <th className="px-5 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                      Time
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                  {recentMetrics.slice(0, 20).map((metric) => (
                    <tr
                      key={metric.id}
                      className="hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors"
                    >
                      <td className="px-5 py-3.5 text-sm font-medium text-gray-900 dark:text-gray-100 whitespace-nowrap">
                        {metric.name}
                      </td>
                      <td className="px-5 py-3.5 text-sm font-mono text-gray-600 dark:text-gray-300 whitespace-nowrap">
                        {parseFloat(metric.value).toFixed(2)}ms
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${
                            metric.rating === "good"
                              ? "bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                              : metric.rating === "poor"
                              ? "bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                              : "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                          }`}
                        >
                          {metric.rating}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-sm text-gray-600 dark:text-gray-400 truncate max-w-xs">
                        {metric.url}
                      </td>
                      <td className="px-5 py-3.5 text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
                        {new Date(metric.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default function PerformancePage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto space-y-6 animate-pulse">
          <div className="h-9 w-60 rounded-xl bg-gray-200 dark:bg-gray-800" />
          <div className="h-48 rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700" />
        </div>
      }
    >
      <PerformanceContent />
    </Suspense>
  );
}
