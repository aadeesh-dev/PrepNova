import { Suspense } from "react";
import { connection } from "next/server";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { MapDemoClient } from "./MapDemoClient";
import { SavedTripsPanel } from "./SavedTripsPanel";

export const metadata = {
  title: "Learning Hubs & Exam Centers Map | PrepNova",
  description:
    "Locate Kendriya Vidyalayas, rural offline study hubs, free libraries, and exam centers with route optimization.",
};

async function MapDemoContent() {
  await connection();
  const session = await auth();
  if (!session?.user) redirect("/login");

  return (
    <div className="space-y-6 pb-8">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-2xl">🗺️</span>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">
              Learning Hubs &amp; Exam Centers Map
            </h1>
            <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 font-medium">
              Live
            </span>
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400 max-w-2xl">
            Explore Kendriya Vidyalayas, rural offline AI study hubs, NTA exam centers, and free
            public libraries — and plan travel routes for exam day.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { icon: "🏫", label: "Study Hubs" },
            { icon: "📝", label: "Exam Centers" },
            { icon: "🔀", label: "Route Optimiser" },
            { icon: "📡", label: "Live GPS" },
          ].map((f) => (
            <span
              key={f.label}
              className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-400 bg-white dark:bg-gray-800"
            >
              {f.icon} {f.label}
            </span>
          ))}
        </div>
      </div>

      <MapDemoClient />

      <div className="space-y-3 pt-2">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">
            💾 My Saved Exam Routes
          </h2>
          <span className="text-xs text-gray-400 dark:text-gray-500">
            Click <strong>Save Trip</strong> after planning a route to store it here.
          </span>
        </div>
        <SavedTripsPanel />
      </div>
    </div>
  );
}

export default function MapDemoPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6 animate-pulse">
          <div className="h-12 w-72 rounded-xl bg-gray-200 dark:bg-gray-800" />
          <div className="h-[520px] rounded-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700" />
        </div>
      }
    >
      <MapDemoContent />
    </Suspense>
  );
}
