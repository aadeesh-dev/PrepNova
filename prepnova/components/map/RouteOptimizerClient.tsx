"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { useTheme } from "next-themes";
import Map, { Marker, Source, Layer } from "react-map-gl/maplibre";
import type { MapRef, MapLayerMouseEvent } from "react-map-gl/maplibre";
import type { LngLatBoundsLike } from "maplibre-gl";
import type { MapPoint, MapTheme, OsrmGeometry } from "@/lib/map/types";
import { nearestNeighborTSP, totalRouteKm, haversineKm } from "@/lib/map/tsp";
import { generateId } from "@/lib/utils";
import { MapSearchBar } from "./MapSearchBar";
import { TransportModeSelector } from "./AnimatedVehicle";
import type { TransportMode } from "./AnimatedVehicle";
import { NavigationMode } from "./NavigationMode";
import { getBasemapStyle } from "@/lib/map/styles";

interface UserLoc { lat: number; lng: number; heading?: number | null; }

async function fetchSegments(ordered: MapPoint[], base: string): Promise<OsrmGeometry[]> {
  const segs: OsrmGeometry[] = [];
  for (let i = 0; i < ordered.length - 1; i++) {
    try {
      const url = `${base}/route/v1/driving/${ordered[i].lng},${ordered[i].lat};${ordered[i + 1].lng},${ordered[i + 1].lat}?overview=full&geometries=geojson`;
      const data = await fetch(url).then((r) => r.json());
      segs.push(data.routes?.[0]?.geometry ?? gcArc(ordered[i], ordered[i + 1]));
    } catch {
      segs.push(gcArc(ordered[i], ordered[i + 1]));
    }
  }
  return segs;
}

/** Great-circle arc with N interpolated points — looks smooth on the map for any distance */
function gcArc(a: MapPoint, b: MapPoint, steps = 24): OsrmGeometry {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const lat1 = toRad(a.lat), lon1 = toRad(a.lng);
  const lat2 = toRad(b.lat), lon2 = toRad(b.lng);
  const d = 2 * Math.asin(Math.sqrt(Math.sin((lat2 - lat1) / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2));
  const coords: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    if (d === 0) { coords.push([a.lng, a.lat]); continue; }
    const f = i / steps;
    const A = Math.sin((1 - f) * d) / Math.sin(d);
    const B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(lat1) * Math.cos(lon1) + B * Math.cos(lat2) * Math.cos(lon2);
    const y = A * Math.cos(lat1) * Math.sin(lon1) + B * Math.cos(lat2) * Math.sin(lon2);
    const z = A * Math.sin(lat1) + B * Math.sin(lat2);
    coords.push([toDeg(Math.atan2(y, x)), toDeg(Math.atan2(z, Math.sqrt(x * x + y * y)))]);
  }
  return { type: "LineString", coordinates: coords };
}

interface Props {
  points: MapPoint[];
  theme: MapTheme;
  osrmBaseUrl?: string;
  onClose: () => void;
  center?: [number, number];
  height?: string;
  /** Pre-populate and auto-optimize on mount (used by SavedTripsPanel) */
  initialWaypoints?: MapPoint[];
}

export function RouteOptimizerClient({ points, theme, osrmBaseUrl, onClose, center, height = "580px", initialWaypoints }: Props) {
  const mapRef = useRef<MapRef>(null);
  const watchRef = useRef<number | null>(null);
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [dark, setDark] = useState(false);

  // Waypoints & route
  const [waypoints, setWaypoints] = useState<MapPoint[]>([]);
  const [optimizedOrder, setOptimizedOrder] = useState<MapPoint[] | null>(null);
  const [segments, setSegments] = useState<OsrmGeometry[]>([]);
  const [isCalc, setIsCalc] = useState(false);
  const [totalKm, setTotalKm] = useState<number | null>(null);
  const [mode, setMode] = useState<"path-only" | "order-and-path" | null>(null);

  // Live location
  const [userLoc, setUserLoc] = useState<UserLoc | null>(null);
  const [tracking, setTracking] = useState(false);
  const firstFixRef = useRef(true);

  // Trip saving
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [tripName, setTripName] = useState("");
  const [showSaveForm, setShowSaveForm] = useState(false);

  // Navigation
  const [transportMode, setTransportMode] = useState<TransportMode | null>(null);
  const [showModeSelector, setShowModeSelector] = useState(false); // picker before nav start
  const [navActive, setNavActive] = useState(false);

  const base = osrmBaseUrl ?? "https://router.project-osrm.org";

  // ── Declare resetRoute and fitTo first — used by callbacks below ────────
  const resetRoute = () => {
    setOptimizedOrder(null); setSegments([]); setTotalKm(null); setMode(null); setSaved(false); setShowSaveForm(false);
  };

  const fitTo = (pts: MapPoint[]) => {
    if (!mapRef.current || pts.length < 2) return;
    const lngs = pts.map((p) => p.lng), lats = pts.map((p) => p.lat);
    mapRef.current.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 60, duration: 800, maxZoom: 13 });
  };

  // ── Search: add a searched place as a waypoint ─────────────
  const handleSearchSelect = useCallback(({ lat, lng, name }: { lat: number; lng: number; name: string }) => {
    const id = `search-${generateId()}`;
    const point: MapPoint = { id, lat, lng, label: name, type: "poi", description: `Searched: ${name}` };
    setWaypoints((prev) => [...prev, point]);
    resetRoute();
    mapRef.current?.flyTo({ center: [lng, lat], zoom: 13, duration: 800 });
  }, []);

  useEffect(() => { queueMicrotask(() => setMounted(true)); }, []);
  useEffect(() => {
    if (!resolvedTheme) return;
    queueMicrotask(() => setDark(resolvedTheme === "dark"));
  }, [resolvedTheme]);
  useEffect(() => () => {
    if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current);
  }, []);


  // ── Auto-init from saved trip: populate waypoints + optimise immediately ──
  useEffect(() => {
    if (!initialWaypoints || initialWaypoints.length < 2) return;
    const init = async () => {
      setWaypoints(initialWaypoints);
      setIsCalc(true);
      setMode("order-and-path");
      const ordered = nearestNeighborTSP(initialWaypoints);
      setOptimizedOrder(ordered);
      const segs = await fetchSegments(ordered, base);
      setSegments(segs);
      setTotalKm(totalRouteKm(ordered));
      setIsCalc(false);
      // Fit after map has had time to mount
      setTimeout(() => fitTo(ordered), 600);
    };
    init();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Run once on mount only

  const displayOrder = optimizedOrder ?? waypoints;
  const waypointIds = new Set(waypoints.map((w) => w.id));

  const toggleWaypoint = (point: MapPoint) => {
    setWaypoints((prev) => {
      const exists = prev.find((w) => w.id === point.id);
      return exists ? prev.filter((w) => w.id !== point.id) : [...prev, point];
    });
    resetRoute();
  };

  const handleMapClick = useCallback((e: MapLayerMouseEvent) => {
    if ((e.features ?? []).length > 0) return;
    const id = `custom-${generateId()}`;
    setWaypoints((prev) => {
      const n = prev.filter((w) => w.id.startsWith("custom-")).length;
      return [...prev, { id, lat: e.lngLat.lat, lng: e.lngLat.lng, label: `Custom Stop ${n + 1}`, type: "poi", description: "Manually added stop" }];
    });
    resetRoute();
  }, []);

  const move = (from: number, to: number) => {
    setWaypoints((prev) => { const n = [...prev]; const [it] = n.splice(from, 1); n.splice(to, 0, it); return n; });
    resetRoute();
  };

  const remove = (id: string) => {
    setWaypoints((prev) => prev.filter((w) => w.id !== id));
    resetRoute();
  };

  // ── Optimization ──────────────────────────────────────────────────
  const handleOptimizePath = async () => {
    if (waypoints.length < 2) return;
    setIsCalc(true); setMode("path-only"); setOptimizedOrder(null);
    const segs = await fetchSegments(waypoints, base);
    setSegments(segs); setTotalKm(totalRouteKm(waypoints)); fitTo(waypoints); setIsCalc(false);
  };

  const handleOptimizeBoth = async () => {
    if (waypoints.length < 2) return;
    setIsCalc(true); setMode("order-and-path");
    const ordered = nearestNeighborTSP(waypoints);
    setOptimizedOrder(ordered);
    const segs = await fetchSegments(ordered, base);
    setSegments(segs); setTotalKm(totalRouteKm(ordered)); fitTo(ordered); setIsCalc(false);
  };

  // ── Live location ─────────────────────────────────────────────────
  const handleLocate = () => {
    if (tracking) {
      if (watchRef.current !== null) { navigator.geolocation.clearWatch(watchRef.current); watchRef.current = null; }
      setTracking(false); setUserLoc(null); firstFixRef.current = true; return;
    }
    if (!("geolocation" in navigator)) { alert("Your browser does not support geolocation."); return; }
    setTracking(true);
    firstFixRef.current = true;
    watchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const loc: UserLoc = { lat: pos.coords.latitude, lng: pos.coords.longitude, heading: pos.coords.heading };
        setUserLoc(loc);
        if (firstFixRef.current && mapRef.current) {
          firstFixRef.current = false;
          mapRef.current.flyTo({ center: [loc.lng, loc.lat], zoom: 15, duration: 1200 });
          // Auto-add current location as first waypoint if no stops yet
          setWaypoints((prev) => {
            const alreadyHasLoc = prev.find((w) => w.id === 'current-location');
            if (alreadyHasLoc) return prev;
            const locPoint = {
              id: 'current-location',
              lat: loc.lat, lng: loc.lng,
              label: 'My Location',
              type: 'poi' as const,
              description: 'Your current GPS position',
            };
            return [locPoint, ...prev];
          });
          resetRoute();
        }
      },
      (err) => {
        if (watchRef.current !== null) { navigator.geolocation.clearWatch(watchRef.current); watchRef.current = null; }
        setTracking(false);
        if (err.code === 1) {
          alert("Location access denied.\n\nTo fix:\n• Chrome/Edge: Click 🔒 in the address bar → Site settings → Location → Allow\n• Firefox: Click the 🔒 icon → Remove location block\n• Safari: Settings → Privacy → Location Services → Allow");
        } else if (err.code === 2) {
          alert("Unable to get your location. Check that GPS/Location is enabled on your device.");
        } else {
          alert("Location request timed out. Please try again.");
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    );
  };

  // ── Route discoloring: find nearest waypoint to user ─────────────
  const completedUpTo = useMemo(() => {
    if (!userLoc || segments.length === 0 || displayOrder.length === 0) return -1;
    let closestIdx = 0, closestDist = Infinity;
    displayOrder.forEach((wp, i) => {
      const d = haversineKm({ id: "", lat: userLoc.lat, lng: userLoc.lng, label: "", type: "" }, wp);
      if (d < closestDist) { closestDist = d; closestIdx = i; }
    });
    return closestIdx; // segments 0..closestIdx-1 are "behind" user
  }, [userLoc, displayOrder, segments]);

  const splitIndex = completedUpTo > 0 ? completedUpTo : 0;

  const completedGeoJson: GeoJSON.FeatureCollection = {
    type: "FeatureCollection",
    features:
      splitIndex > 0
        ? segments.slice(0, splitIndex).map((g, i) => ({ type: "Feature" as const, properties: { i }, geometry: g }))
        : [],
  };
  const remainingGeoJson: GeoJSON.FeatureCollection = {
    type: "FeatureCollection",
    features: segments.slice(splitIndex).map((g, i) => ({ type: "Feature" as const, properties: { i }, geometry: g })),
  };

  // ── Save trip ─────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!tripName.trim() || displayOrder.length < 2) return;
    setSaving(true);
    try {
      await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: tripName.trim(),
          themeId: theme.id,
          waypoints: displayOrder,
          totalKm,
          optimised: mode === "order-and-path",
        }),
      });
      setSaved(true); setShowSaveForm(false); setTripName("");
      // Notify SavedTripsPanel to refresh without page reload
      window.dispatchEvent(new CustomEvent('trip-saved'));
    } catch { alert("Failed to save trip. Please try again."); }
    finally { setSaving(false); }
  };

  const onLoad = useCallback(() => {
    if (!mapRef.current || points.length === 0) return;
    if (center) { mapRef.current.flyTo({ center, zoom: 10, duration: 0 }); return; }
    if (points.length === 1) { mapRef.current.flyTo({ center: [points[0].lng, points[0].lat], zoom: 13, duration: 0 }); return; }
    const lngs = points.map((p) => p.lng), lats = points.map((p) => p.lat);
    const bounds: LngLatBoundsLike = [[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]];
    mapRef.current.fitBounds(bounds, { padding: 60, duration: 0, maxZoom: 13 });
  }, [points, center]);

  if (!mounted) return null;

  const CAN_OPT = waypoints.length >= 2 && !isCalc;
  const GRAD = `linear-gradient(to right, ${theme.accentColor}, ${theme.routeColor})`;
  const isAppDark = resolvedTheme === "dark";

  return (<>
    <div className="flex flex-col md:flex-row rounded-2xl overflow-hidden border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-sm" style={{ height }}>

      {/* ── Left panel ──────────────────────────────────────────── */}
      <div className="w-full md:w-72 max-h-[260px] md:max-h-none flex-shrink-0 bg-white dark:bg-gray-800 border-b md:border-b-0 md:border-r border-gray-200 dark:border-gray-700 flex flex-col overflow-hidden">

        <div className="flex items-center justify-between px-3.5 py-3 border-b border-gray-200 dark:border-gray-700 flex-shrink-0">
          <div>
            <p className="text-[10px] font-semibold text-gray-400 dark:text-gray-500 uppercase tracking-widest">Route Planner</p>
            <h3 className="text-sm font-bold text-gray-900 dark:text-gray-100 leading-tight">Optimise Stops</h3>
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-full flex items-center justify-center text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-white transition-all" aria-label="Close">×</button>
        </div>

        {/* Search bar */}
        <div className="px-3 pt-2.5 pb-1.5 flex-shrink-0">
          <MapSearchBar
            dark={isAppDark}
            placeholder="Search & add a stop…"
            onSelect={handleSearchSelect}
          />
        </div>
        {/* Empty state */}
        {waypoints.length === 0 && (
          <div className="m-3 p-3 rounded-xl border border-dashed border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/40 text-center flex-shrink-0">
            <p className="text-xl mb-1">🖱️</p>
            <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">
              <span className="text-gray-800 dark:text-gray-200 font-medium">Click markers</span> to add stops.<br />
              <span className="text-gray-800 dark:text-gray-200 font-medium">Tap empty map</span> for custom stop.
            </p>
          </div>
        )}

        {/* Waypoint list */}
        <div className="flex-1 overflow-y-auto px-3 py-1 space-y-1.5 min-h-0 custom-scrollbar">
          {displayOrder.map((wp, i) => {
            const s = theme.markerTypes[wp.type] ?? { color: "#2563eb", icon: "📍", label: wp.type };
            return (
              <div key={wp.id} className="flex items-center gap-2 rounded-xl px-2.5 py-2 bg-gray-50 dark:bg-gray-900/50 border border-gray-200/70 dark:border-gray-700/70 hover:bg-gray-100 dark:hover:bg-gray-700/60 transition-all">
                <div className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0" style={{ backgroundColor: s.color }}>{i + 1}</div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-gray-900 dark:text-gray-100 truncate">{wp.label}</p>
                  <p className="text-[10px] text-gray-500 dark:text-gray-400">{s.icon} {s.label}</p>
                </div>
                <div className="flex gap-0.5 text-gray-400 dark:text-gray-500">
                  <button onClick={() => move(i, i - 1)} disabled={i === 0} className="hover:text-gray-900 dark:hover:text-white disabled:opacity-25 w-5 h-5 flex items-center justify-center text-xs">↑</button>
                  <button onClick={() => move(i, i + 1)} disabled={i === displayOrder.length - 1} className="hover:text-gray-900 dark:hover:text-white disabled:opacity-25 w-5 h-5 flex items-center justify-center text-xs">↓</button>
                  <button onClick={() => remove(wp.id)} className="hover:text-red-500 dark:hover:text-red-400 w-5 h-5 flex items-center justify-center text-xs">×</button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Stats */}
        {totalKm !== null && (
          <div className="mx-3 mb-2 bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 rounded-xl px-3 py-2 flex-shrink-0">
            <div className="grid grid-cols-2 gap-1 text-center">
              <div>
                <p className="text-[9px] text-gray-500 dark:text-gray-400 uppercase">Stops</p>
                <p className="text-base font-bold text-gray-900 dark:text-white">{displayOrder.length}</p>
              </div>
              <div>
                <p className="text-[9px] text-gray-500 dark:text-gray-400 uppercase">Distance</p>
                <p className="text-base font-bold" style={{ color: theme.accentColor }}>
                  {totalKm > 1000 ? `${(totalKm / 1000).toFixed(1)}K` : Math.round(totalKm)} km
                </p>
              </div>
            </div>
            <p className="text-[10px] mt-1 text-center font-medium" style={{ color: mode === "order-and-path" ? "#16a34a" : theme.accentColor }}>
              {mode === "order-and-path" ? "✓ Order & path optimised" : "✓ Path optimised (your order)"}
            </p>
          </div>
        )}

        {/* Save trip form */}
        {showSaveForm && (
          <div className="mx-3 mb-2 bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700 rounded-xl p-2.5 flex-shrink-0 space-y-1.5">
            <p className="text-[10px] text-gray-500 dark:text-gray-400 font-medium">Name this trip</p>
            <input
              type="text"
              value={tripName}
              onChange={(e) => setTripName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSave()}
              placeholder="e.g. Monday Collection Route"
              className="w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:border-[rgb(var(--accent-rgb))]"
              autoFocus
            />
            <div className="flex gap-1.5">
              <button onClick={handleSave} disabled={saving || !tripName.trim()} className="flex-1 py-1.5 rounded-lg text-xs font-semibold text-white disabled:opacity-40 transition-all" style={{ background: GRAD }}>
                {saving ? "Saving…" : "Save"}
              </button>
              <button onClick={() => setShowSaveForm(false)} className="px-3 py-1.5 rounded-lg text-xs text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white border border-gray-200 dark:border-gray-700 transition-all">✕</button>
            </div>
          </div>
        )}

        {/* Action buttons */}
        <div className="px-3 pb-3 space-y-1.5 border-t border-gray-200 dark:border-gray-700 pt-2.5 flex-shrink-0">
          <button
            onClick={handleOptimizePath}
            disabled={!CAN_OPT}
            className="w-full py-2 rounded-xl text-xs font-semibold text-white transition-all disabled:bg-gray-200 dark:disabled:bg-gray-700 disabled:text-gray-400 dark:disabled:text-gray-500 disabled:cursor-not-allowed shadow-sm"
            style={{ background: CAN_OPT ? "#2563eb" : undefined }}
          >
            🛣️ {isCalc && mode === "path-only" ? "Calculating…" : "Optimise Path"}
          </button>
          <p className="text-[9px] text-gray-400 dark:text-gray-500 text-center -mt-0.5 mb-0.5">Keeps your 1→2→3 order</p>
          <button
            onClick={handleOptimizeBoth}
            disabled={!CAN_OPT}
            className="w-full py-2 rounded-xl text-xs font-semibold text-white transition-all disabled:bg-gray-200 dark:disabled:bg-gray-700 disabled:text-gray-400 dark:disabled:text-gray-500 disabled:cursor-not-allowed shadow-sm"
            style={{ background: CAN_OPT ? GRAD : undefined }}
          >
            🔀 {isCalc && mode === "order-and-path" ? "Calculating…" : "Optimise Order + Path"}
          </button>
          <p className="text-[9px] text-gray-400 dark:text-gray-500 text-center -mt-0.5">Finds most efficient sequence</p>

          {/* Save button — only when a route exists */}
          {segments.length > 0 && !saved && !showSaveForm && (
            <button onClick={() => setShowSaveForm(true)} className="w-full py-2 rounded-xl text-xs font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 border border-gray-200 dark:border-gray-700 transition-all">
              💾 Save Trip
            </button>
          )}
          {saved && (
            <p className="text-[10px] text-center text-green-600 dark:text-green-400 font-medium">✓ Trip saved to your account</p>
          )}

          {/* Start Navigation — only when route is calculated */}
          {segments.length > 0 && (optimizedOrder ?? waypoints).length >= 2 && (
            <button
              onClick={() => setShowModeSelector(true)}
              className="w-full py-2 rounded-xl text-xs font-bold text-white transition-all shadow-sm"
              style={{ background: "linear-gradient(135deg,#2563eb,#7c3aed)" }}
            >
              🧭 Start Navigation
            </button>
          )}

          {waypoints.length > 0 && (
            <button onClick={() => { setWaypoints([]); resetRoute(); }} className="w-full py-1.5 rounded-lg text-[11px] text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-all">
              Clear all
            </button>
          )}
        </div>
      </div>

      {/* ── Map ──────────────────────────────────────────────────── */}
      <div className="flex-1 relative min-w-0 min-h-[300px]">
        {/* Controls */}
        <div className="absolute top-2.5 right-2.5 z-10 flex gap-1.5">
          <button
            onClick={handleLocate}
            className={`px-2.5 py-1.5 rounded-lg text-xs shadow border transition-all font-medium ${
              tracking
                ? "bg-blue-600 text-white border-blue-500"
                : "bg-white/90 dark:bg-gray-800/90 text-gray-700 dark:text-gray-200 hover:bg-white dark:hover:bg-gray-700 border-gray-200/60 dark:border-gray-600/60"
            }`}
          >
            {tracking ? "📡 Live — tap to stop" : "◎ My Location"}
          </button>
          <button
            onClick={() => setDark((d) => !d)}
            className="px-2.5 py-1.5 rounded-lg text-xs bg-white/90 dark:bg-gray-800/90 shadow text-gray-700 dark:text-gray-200 hover:bg-white dark:hover:bg-gray-700 border border-gray-200/60 dark:border-gray-600/60"
            aria-label="Toggle map dark mode"
          >
            {dark ? "☀️" : "🌙"}
          </button>
        </div>

        <Map
          ref={mapRef}
          initialViewState={{ longitude: center?.[0] ?? 0, latitude: center?.[1] ?? 20, zoom: 2 }}
          mapStyle={getBasemapStyle(dark ? "dark" : "light")}
          onLoad={onLoad}
          onClick={handleMapClick}
          attributionControl={false}
          style={{ width: "100%", height: "100%" }}
          cursor="crosshair"
        >
          {/* Completed route segments — greyed out with dashes */}
          {completedGeoJson.features.length > 0 && (
            <Source id="completed-route" type="geojson" data={completedGeoJson}>
              <Layer id="completed-line" type="line" layout={{ "line-join": "round", "line-cap": "round" }} paint={{ "line-color": "#9ca3af", "line-width": 4, "line-opacity": 0.6, "line-dasharray": [2, 2] }} />
            </Source>
          )}

          {/* Remaining route segments — crisp solid theme color */}
          {remainingGeoJson.features.length > 0 && (
            <Source id="remaining-route" type="geojson" data={remainingGeoJson}>
              <Layer id="remaining-casing" type="line" layout={{ "line-join": "round", "line-cap": "round" }} paint={{ "line-color": theme.routeColor, "line-width": 9, "line-opacity": 0.22 }} />
              <Layer id="remaining-line" type="line" layout={{ "line-join": "round", "line-cap": "round" }} paint={{ "line-color": theme.routeColor, "line-width": 4.5, "line-opacity": 0.95 }} />
            </Source>
          )}

          {/* Theme markers */}
          {points.map((point) => {
            const s = theme.markerTypes[point.type] ?? { color: theme.accentColor, icon: "📍", size: 36 };
            const sz = s.size ?? 36;
            const selected = waypointIds.has(point.id);
            const idx = displayOrder.findIndex((w) => w.id === point.id);
            return (
              <Marker key={point.id} longitude={point.lng} latitude={point.lat} anchor="bottom"
                onClick={(e) => { e.originalEvent.stopPropagation(); toggleWaypoint(point); }}>
                <div className="relative cursor-pointer transition-all duration-200" style={{ transform: selected ? "scale(1.2)" : "scale(0.9)", opacity: selected ? 1 : 0.55 }}>
                  <svg width={sz} height={Math.round(sz * 1.3)} viewBox="0 0 36 44"
                    style={{ filter: selected ? `drop-shadow(0 0 6px ${s.color})` : "drop-shadow(0 1px 3px rgba(0,0,0,0.3))" }}>
                    <path d="M18 0C8.059 0 0 8.059 0 18c0 9.941 18 26 18 26S36 27.941 36 18C36 8.059 27.941 0 18 0z" fill={s.color} />
                    <circle cx="18" cy="18" r="9" fill="white" fillOpacity={selected ? 0.35 : 0.15} />
                  </svg>
                  <span className="absolute select-none pointer-events-none" style={{ top: "38%", left: "50%", transform: "translate(-50%,-50%)", fontSize: Math.round(sz * 0.42) }}>{s.icon}</span>
                  {selected && idx >= 0 && (
                    <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white border-2 border-white" style={{ backgroundColor: theme.accentColor }}>{idx + 1}</div>
                  )}
                </div>
              </Marker>
            );
          })}

          {/* Draggable custom stops — drag to reposition */}
          {waypoints.filter((w) => w.id.startsWith("custom-") || w.id.startsWith("search-")).map((wp) => {
            const idx = displayOrder.findIndex((w) => w.id === wp.id);
            return (
              <Marker
                key={wp.id}
                longitude={wp.lng}
                latitude={wp.lat}
                anchor="bottom"
                draggable
                onDragEnd={(e) => {
                  const { lat, lng } = e.lngLat;
                  setWaypoints((prev) =>
                    prev.map((w) => w.id === wp.id ? { ...w, lat, lng } : w)
                  );
                  resetRoute();
                }}
                onClick={(e) => { e.originalEvent.stopPropagation(); toggleWaypoint(wp); }}
              >
                <div className="relative cursor-grab active:cursor-grabbing">
                  <svg width={32} height={42} viewBox="0 0 36 44" style={{ filter: `drop-shadow(0 0 4px ${theme.accentColor})` }}>
                    <path d="M18 0C8.059 0 0 8.059 0 18c0 9.941 18 26 18 26S36 27.941 36 18C36 8.059 27.941 0 18 0z" fill={theme.accentColor} />
                    <circle cx="18" cy="18" r="9" fill="white" fillOpacity="0.3" />
                  </svg>
                  <span className="absolute select-none pointer-events-none text-sm" style={{ top: "38%", left: "50%", transform: "translate(-50%,-50%)" }}>📌</span>
                  {idx >= 0 && (
                    <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white border-2 border-white" style={{ backgroundColor: theme.accentColor }}>{idx + 1}</div>
                  )}
                  {/* Drag handle hint */}
                  <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-[8px] text-white/60 whitespace-nowrap bg-black/40 rounded px-1">drag</div>
                </div>
              </Marker>
            );
          })}



          {/* Live location — pulsing blue pin */}
          {userLoc && (
            <Marker longitude={userLoc.lng} latitude={userLoc.lat} anchor="center" rotation={userLoc.heading ?? 0}>
              <div className="relative flex items-center justify-center w-10 h-10">
                {/* Outer pulse ring */}
                <div className="absolute inset-0 rounded-full bg-blue-400 opacity-25 animate-ping" />
                {/* Accuracy ring */}
                <div className="absolute w-8 h-8 rounded-full bg-blue-400 opacity-20" />
                {/* Pin body */}
                <div className="relative w-5 h-5 rounded-full bg-blue-600 border-3 border-white shadow-xl z-10" style={{ border: "3px solid white" }} />
              </div>
            </Marker>
          )}
        </Map>

        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 bg-black/60 backdrop-blur-sm text-white text-[11px] px-3 py-1.5 rounded-full pointer-events-none whitespace-nowrap">
          Click markers to add · Tap map for custom stop
        </div>
        <div className="absolute bottom-1 right-2 text-[9px] text-white/30 pointer-events-none">© OpenStreetMap, © CARTO</div>

        {/* Transport mode picker — shown when user clicks Start Navigation */}
        {showModeSelector && (
          <TransportModeSelector
            onSelect={(m) => { setTransportMode(m); setShowModeSelector(false); setNavActive(true); }}
            onDismiss={() => setShowModeSelector(false)}
          />
        )}
      </div>
    </div>

    {/* ── Full-screen NavigationMode overlay ── */}
    {navActive && transportMode && (
      <NavigationMode
        waypoints={optimizedOrder ?? waypoints}
        mode={transportMode as TransportMode}
        onExit={() => setNavActive(false)}
        osrmBaseUrl={osrmBaseUrl}
      />
    )}
  </>);
}
