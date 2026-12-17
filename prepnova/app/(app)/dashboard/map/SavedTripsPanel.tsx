"use client";

import { useState, useEffect, useCallback } from "react";
import type { MapPoint } from "@/lib/map/types";
import { themes } from "@/lib/map/themes";

interface SavedTrip {
  id: string;
  name: string;
  themeId: string;
  waypoints: MapPoint[];
  totalKm: string | null;
  optimised: boolean;
  createdAt: string;
}

function themeLabel(id: string): string {
  return Object.values(themes).find((t) => t.id === id)?.displayName ?? id;
}

function themeColor(id: string): string {
  return Object.values(themes).find((t) => t.id === id)?.accentColor ?? "#6b7280";
}

export function SavedTripsPanel() {
  const [trips, setTrips] = useState<SavedTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);

  const fetchTrips = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/trips");
      if (res.ok) setTrips(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => { await fetchTrips(); })();
  }, [fetchTrips]);

  // Auto-refresh when a trip is saved anywhere on the page
  useEffect(() => {
    window.addEventListener("trip-saved", fetchTrips);
    return () => window.removeEventListener("trip-saved", fetchTrips);
  }, [fetchTrips]);

  const deleteTrip = async (id: string) => {
    setDeleting(id);
    await fetch(`/api/trips/${id}`, { method: "DELETE" });
    setTrips((prev) => prev.filter((t) => t.id !== id));
    setDeleting(null);
  };

  /** Fire event → MapDemoClient opens the trip in the EXISTING map window at top */
  const openInMap = (trip: SavedTrip) => {
    window.dispatchEvent(
      new CustomEvent("trip-open", {
        detail: { waypoints: trip.waypoints, themeId: trip.themeId, name: trip.name },
      })
    );
  };

  if (loading) return (
    <div className="flex items-center gap-2 text-sm text-gray-400 py-2">
      <div className="w-4 h-4 border-2 border-gray-600 border-t-transparent rounded-full animate-spin" />
      Loading saved trips…
    </div>
  );

  if (trips.length === 0) return (
    <div className="rounded-xl border border-dashed border-gray-200 dark:border-gray-700 p-5 text-center">
      <p className="text-2xl mb-1.5">🗺️</p>
      <p className="text-sm font-medium text-gray-600 dark:text-gray-400">No saved trips yet</p>
      <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
        Optimise a route and hit <strong>Save Trip</strong> — it&apos;ll appear here.
      </p>
    </div>
  );

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {trips.map((trip) => {
        const color = themeColor(trip.themeId);
        return (
          <div
            key={trip.id}
            className="rounded-2xl border bg-white dark:bg-gray-800 p-4 flex flex-col gap-3 group hover:shadow-md transition-all shadow-sm"
            style={{ borderColor: `${color}30` }}
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate" style={{ color }}>{themeLabel(trip.themeId)}</p>
                <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100 truncate mt-0.5">{trip.name}</h3>
              </div>
              <button
                onClick={() => deleteTrip(trip.id)}
                disabled={deleting === trip.id}
                className="flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-gray-300 hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all text-sm opacity-0 group-hover:opacity-100"
                aria-label="Delete trip"
              >
                {deleting === trip.id ? "…" : "×"}
              </button>
            </div>

            {/* Stats */}
            <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400">
              <span>📍 {trip.waypoints.length} stops</span>
              {trip.totalKm && (
                <span>🛣 {Number(trip.totalKm) > 1000
                  ? `${(Number(trip.totalKm) / 1000).toFixed(1)}K km`
                  : `${Math.round(Number(trip.totalKm))} km`}
                </span>
              )}
              {trip.optimised && <span className="text-green-500">✓ Optimised</span>}
            </div>

            {/* Waypoint list preview */}
            <div className="flex flex-wrap gap-1">
              {trip.waypoints.slice(0, 4).map((wp, i) => (
                <span
                  key={wp.id}
                  className="text-[10px] px-1.5 py-0.5 rounded-md font-medium"
                  style={{ background: `${color}18`, color }}
                >
                  {i + 1}. {wp.label.length > 16 ? wp.label.slice(0, 16) + "…" : wp.label}
                </span>
              ))}
              {trip.waypoints.length > 4 && (
                <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-400">
                  +{trip.waypoints.length - 4} more
                </span>
              )}
            </div>

            {/* Open in the existing map — not a new instance */}
            <button
              onClick={() => openInMap(trip)}
              className="mt-auto w-full py-2 rounded-lg text-xs font-semibold text-white transition-all hover:opacity-90 active:scale-[0.98]"
              style={{ background: `linear-gradient(to right, ${color}, ${color}bb)` }}
            >
              Open Route in Map ↑
            </button>
          </div>
        );
      })}
    </div>
  );
}
