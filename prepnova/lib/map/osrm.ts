"use client";

import { useState, useEffect, useRef, startTransition } from "react";

import type { OsrmGeometry, OsrmRouteResult } from "./types";

const DEFAULT_OSRM = "https://router.project-osrm.org";

/** In-memory cache so repeated renders don't hammer the public OSRM server */
const routeCache = new Map<string, OsrmGeometry>();

function cacheKey(
  from: [number, number],
  to: [number, number]
): string {
  return `${from[0].toFixed(4)},${from[1].toFixed(4)};${to[0].toFixed(4)},${to[1].toFixed(4)}`;
}

/**
 * Fetch a real road-following route between two [lng,lat] points
 * using the free public OSRM demo server.
 *
 * For production, pass osrmBaseUrl pointing to a self-hosted instance.
 * The public server is throttled — do not use in load-testing scenarios.
 */
export function useOsrmRoute(
  from: [number, number] | null,
  to: [number, number] | null,
  osrmBaseUrl = DEFAULT_OSRM
): OsrmRouteResult {
  const [result, setResult] = useState<OsrmRouteResult>({
    geojson: null,
    distance: null,
    duration: null,
    loading: false,
    error: null,
  });

  const abortRef = useRef<AbortController | null>(null);

  const fromLng = from?.[0] ?? null;
  const fromLat = from?.[1] ?? null;
  const toLng   = to?.[0]   ?? null;
  const toLat   = to?.[1]   ?? null;

  useEffect(() => {
    if (fromLng === null || fromLat === null || toLng === null || toLat === null) return;

    const fromCoords: [number, number] = [fromLng, fromLat];
    const toCoords:   [number, number] = [toLng,   toLat];

    const key = cacheKey(fromCoords, toCoords);
    if (routeCache.has(key)) {
      startTransition(() => setResult({
        geojson: routeCache.get(key)!,
        distance: null,
        duration: null,
        loading: false,
        error: null,
      }));
      return;
    }

    abortRef.current?.abort();
    abortRef.current = new AbortController();

    startTransition(() => setResult((r) => ({ ...r, loading: true, error: null })));


    const url =
      `${osrmBaseUrl}/route/v1/driving/` +
      `${fromLng},${fromLat};${toLng},${toLat}` +
      `?overview=full&geometries=geojson`;

    fetch(url, { signal: abortRef.current.signal })
      .then((r) => r.json())
      .then((data) => {
        if (data.code !== "Ok" || !data.routes?.[0]) {
          throw new Error("OSRM: no route found");
        }
        const route = data.routes[0];
        const geo = route.geometry as OsrmGeometry;
        routeCache.set(key, geo);
        setResult({
          geojson: geo,
          distance: route.distance,
          duration: route.duration,
          loading: false,
          error: null,
        });
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        console.warn("[OSRM] Routing failed, using straight line:", err.message);
        // Graceful fallback: straight line between the two points
        const straightLine: OsrmGeometry = {
          type: "LineString",
          coordinates: [fromCoords, toCoords],
        };
        setResult({
          geojson: straightLine,
          distance: null,
          duration: null,
          loading: false,
          error: "OSRM unavailable — showing straight line",
        });
      });

    return () => abortRef.current?.abort();
  }, [fromLng, fromLat, toLng, toLat, osrmBaseUrl]);

  return result;
}

/**
 * Convert meters + seconds into human-readable strings.
 */
export function formatRoute(
  distance: number | null,
  duration: number | null
): { dist: string; time: string } {
  const dist =
    distance === null
      ? "—"
      : distance < 1000
      ? `${Math.round(distance)} m`
      : `${(distance / 1000).toFixed(1)} km`;

  const time =
    duration === null
      ? "—"
      : duration < 60
      ? `${Math.round(duration)} sec`
      : `${Math.round(duration / 60)} min`;

  return { dist, time };
}
