"use client";

import { useRouter } from "next/navigation";

interface TripCardProps {
  tripId: string;
  name: string;
  stops: string[];
  km: number;
}

export function TripCard({ name, stops, km }: TripCardProps) {
  const router = useRouter();

  return (
    <div className="my-2 rounded-2xl border border-blue-200 dark:border-blue-900/60 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-indigo-950/40 p-4 max-w-sm shadow-sm">
      {/* Header */}
      <div className="flex items-center gap-2 mb-3">
        <span className="text-xl">🗺️</span>
        <div>
          <p className="text-[10px] text-blue-500 dark:text-blue-400 font-semibold uppercase tracking-wide">Route Saved</p>
          <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100 leading-tight">{name}</h3>
        </div>
      </div>

      {/* Stop list */}
      <div className="space-y-1 mb-3">
        {stops.slice(0, 5).map((stop, i) => (
          <div key={i} className="flex items-center gap-2">
            <div className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[9px] font-bold flex-shrink-0">
              {i + 1}
            </div>
            <span className="text-xs text-gray-700 dark:text-gray-300 truncate">{stop}</span>
          </div>
        ))}
        {stops.length > 5 && (
          <p className="text-[10px] text-gray-400 ml-7">+{stops.length - 5} more stops</p>
        )}
      </div>

      {/* Stats row */}
      <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400 mb-3">
        <span>📍 {stops.length} stops</span>
        <span>🛣 ~{km > 1000 ? `${(km / 1000).toFixed(1)}K` : km} km</span>
        <span className="text-green-500 font-medium">✓ Optimised</span>
      </div>

      {/* CTA */}
      <button
        onClick={() => router.push("/dashboard/map")}
        className="w-full py-2 rounded-xl text-xs font-semibold text-white transition-all hover:opacity-90 active:scale-95"
        style={{ background: "linear-gradient(to right, #2563eb, #4f46e5)" }}
      >
        Open on Map →
      </button>
    </div>
  );
}

/**
 * Parse [TRIP_CARD:id=...|name=...|stops=...|km=...] tags from message content.
 * Also strips all internal action tags so they never render raw
 * (both during streaming and when loaded from DB).
 */
export function parseTripCards(content: string): {
  text: string;
  cards: TripCardProps[];
} {
  const regex = /\[TRIP_CARD:([^\]]*)\]/g;
  const cards: TripCardProps[] = [];
  let match;

  while ((match = regex.exec(content)) !== null) {
    const params: Record<string, string> = {};
    match[1].split('|').forEach(p => {
      const i = p.indexOf('=');
      if (i !== -1) params[p.slice(0, i)] = p.slice(i + 1);
    });
    if (params.id) {
      cards.push({
        tripId: params.id,
        name: params.name ?? 'Planned Trip',
        stops: (params.stops ?? '').split(',').filter(Boolean),
        km: parseInt(params.km ?? '0'),
      });
    }
  }

  // Deduplicate by tripId — prevents duplicate React keys when the same tag
  // appears more than once (DB save + streaming overlap)
  const seen = new Set<string>();
  const deduped = cards.filter(c => { if (seen.has(c.tripId)) return false; seen.add(c.tripId); return true; });

  // Strip ALL internal action tags
  const text = content
    .replace(/\[TRIP_CARD:[^\]]*\]/g, '')
    .replace(/\[MAP_ACTION:[^\]]*\]/g, '')
    .replace(/\[SCHEDULER_ACTION:[^\]]*\]/g, '')
    .replace(/\[SCHEDULER_EVENT:[^\]]*\]/g, '')
    .trim();

  return { text, cards: deduped };
}

// ─── Scheduler Event Card ─────────────────────────────────────────────────────
export interface SchedulerCardProps {
  title: string;
  date: string;
  priority: string;
}

export function SchedulerCard({ title, date, priority }: SchedulerCardProps) {
  const priorityColor = priority === "High" ? "#ef4444" : priority === "Medium" ? "#f59e0b" : "#6b7280";
  return (
    <div className="my-2 rounded-2xl border border-purple-200 dark:border-purple-900/60 bg-gradient-to-br from-purple-50 to-pink-50 dark:from-purple-950/40 dark:to-pink-950/40 p-4 max-w-sm shadow-sm">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-xl">📅</span>
        <div className="flex-1 min-w-0">
          <p className="text-[10px] text-purple-500 dark:text-purple-400 font-semibold uppercase tracking-wide">Event Scheduled</p>
          <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100 leading-tight truncate">{title}</h3>
        </div>
      </div>
      <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 mb-3">
        <span>🗓 {date}</span>
        <span
          className="px-2 py-0.5 rounded-full text-[10px] font-semibold text-white"
          style={{ background: priorityColor }}
        >{priority}</span>
      </div>
      <a
        href="/dashboard/scheduler"
        className="block w-full py-2 rounded-xl text-xs font-semibold text-white text-center transition-all hover:opacity-90 active:scale-95"
        style={{ background: "linear-gradient(to right,#7c3aed,#db2777)" }}
      >
        View in Scheduler →
      </a>
    </div>
  );
}

export function parseSchedulerCards(content: string): {
  text: string;
  cards: SchedulerCardProps[];
} {
  const regex = /\[SCHEDULER_EVENT:([^\]]*)\]/g;
  const cards: SchedulerCardProps[] = [];
  let match;
  while ((match = regex.exec(content)) !== null) {
    const params: Record<string, string> = {};
    match[1].split("|").forEach(p => {
      const i = p.indexOf("=");
      if (i !== -1) params[p.slice(0, i).trim()] = p.slice(i + 1).trim();
    });
    if (params.title) {
      cards.push({ title: params.title, date: params.date ?? "", priority: params.priority ?? "Normal" });
    }
  }
  const seenSched = new Set<string>();
  const deduped = cards.filter(c => {
    const key = `${c.title}|${c.date}`;
    if (seenSched.has(key)) return false;
    seenSched.add(key);
    return true;
  });
  const text = content.replace(/\[SCHEDULER_EVENT:[^\]]*\]/g, "").trim();
  return { text, cards: deduped };
}

// ─── Product Card Parsing ───────────────────────────────────────────────────
export interface ProductCardData {
  id: string;
  name: string;
  price: string;
  image?: string;
  category?: string;
}

export function parseProductCards(content: string): {
  text: string;
  productCards: ProductCardData[];
} {
  const regex = /\[PRODUCT_CARD:([^\]]*)\]/g;
  const cards: ProductCardData[] = [];
  let match;
  while ((match = regex.exec(content)) !== null) {
    const params: Record<string, string> = {};
    match[1].split("|").forEach(p => {
      const i = p.indexOf("=");
      if (i !== -1) params[p.slice(0, i).trim()] = p.slice(i + 1).trim();
    });
    if (params.id && params.name) {
      cards.push({
        id: params.id,
        name: params.name,
        price: params.price || "0",
        image: params.image,
        category: params.category,
      });
    }
  }
  const seen = new Set<string>();
  const deduped = cards.filter(c => {
    if (seen.has(c.id)) return false;
    seen.add(c.id);
    return true;
  });
  const text = content.replace(/\[PRODUCT_CARD:[^\]]*\]/g, "").trim();
  return { text, productCards: deduped };
}

/** Parse trip cards, scheduler cards, and product cards in one pass */
export function parseAllCards(content: string): {
  text: string;
  tripCards: TripCardProps[];
  schedulerCards: SchedulerCardProps[];
  productCards: ProductCardData[];
} {
  const { text: t1, cards: tripCards } = parseTripCards(content);
  const { text: t2, cards: schedulerCards } = parseSchedulerCards(t1);
  const { text, productCards } = parseProductCards(t2);
  return { text, tripCards, schedulerCards, productCards };
}
