"use client";

/**
 * NavigationMode — Full-screen Google-Maps-style navigation overlay.
 *
 * Features:
 *  • 62° pitch map (looks like a GPS dashboard)
 *  • Live GPS with EMA smoothing + jitter reduction
 *  • Compass via deviceorientationabsolute (iOS permission handled)
 *  • GPS heading fallback when no compass available
 *  • Map bearing = heading → vehicle always points "up" on screen
 *  • Vehicle SVG marker at live GPS position
 *  • Route line calculated from current GPS → waypoints (via OSRM)
 *  • Off-route detection (>90m) → auto reroute after 3s debounce
 *  • Speed + distance-remaining HUD
 */

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import Map, { Marker, Source, Layer } from "react-map-gl/maplibre";
import type { MapRef } from "react-map-gl/maplibre";
import type { MapPoint } from "@/lib/map/types";
import { VehicleIcon } from "./AnimatedVehicle";
import type { TransportMode } from "./AnimatedVehicle";
import { CARTO_GL_STYLES } from "@/lib/map/styles";

interface NavigationModeProps {
  /** Waypoints to navigate through (already TSP-ordered) */
  waypoints: MapPoint[];
  mode: TransportMode;
  onExit: () => void;
  osrmBaseUrl?: string;
}

// EMA factors
const GPS_ALPHA = 0.4;  // 0=no update, 1=no smoothing
const HDG_ALPHA = 0.15; // compass, smoother to avoid jitter

// Degrees → radians
const RAD = Math.PI / 180;

/** Haversine distance in metres */
function distM([lng1, lat1]: [number, number], [lng2, lat2]: [number, number]): number {
  const R = 6_371_000;
  const dLat = (lat2 - lat1) * RAD;
  const dLng = (lng2 - lng1) * RAD;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Smoothly interpolate bearing avoiding 359→1 wrap-around swing */
function smoothAngle(prev: number, next: number, alpha: number): number {
  let diff = next - prev;
  while (diff > 180) diff -= 360;
  while (diff < -180) diff += 360;
  return (prev + diff * alpha + 360) % 360;
}

/** Perpendicular distance (metres) from a point to a polyline — full haversine projection */
function distToPolyline(p: [number, number], coords: [number, number][]): number {
  let minD = Infinity;
  for (let i = 0; i < coords.length - 1; i++) {
    const A = coords[i], B = coords[i + 1];
    const AB = distM(A, B);
    if (AB < 1) { minD = Math.min(minD, distM(p, A)); continue; }
    // Project using bearing-based fraction (avoids degree-space distortion)
    const bearAB = Math.atan2(
      Math.sin((B[0] - A[0]) * RAD) * Math.cos(B[1] * RAD),
      Math.cos(A[1] * RAD) * Math.sin(B[1] * RAD) -
        Math.sin(A[1] * RAD) * Math.cos(B[1] * RAD) * Math.cos((B[0] - A[0]) * RAD)
    );
    const bearAP = Math.atan2(
      Math.sin((p[0] - A[0]) * RAD) * Math.cos(p[1] * RAD),
      Math.cos(A[1] * RAD) * Math.sin(p[1] * RAD) -
        Math.sin(A[1] * RAD) * Math.cos(p[1] * RAD) * Math.cos((p[0] - A[0]) * RAD)
    );
    const AP = distM(A, p);
    const along = AP * Math.cos(bearAP - bearAB);
    const t = Math.max(0, Math.min(1, along / AB));
    // Interpolate point on segment
    const interpLng = A[0] + t * (B[0] - A[0]);
    const interpLat = A[1] + t * (B[1] - A[1]);
    minD = Math.min(minD, distM(p, [interpLng, interpLat]));
  }
  return minD;
}

/** Sum route length from nearest point to end (in metres) */
function distRemaining(p: [number, number], coords: [number, number][]): number {
  if (coords.length < 2) return 0;
  let nearIdx = 0, minD = Infinity;
  coords.forEach((c, i) => { const d = distM(p, c); if (d < minD) { minD = d; nearIdx = i; } });
  let total = 0;
  for (let i = nearIdx; i < coords.length - 1; i++) total += distM(coords[i], coords[i + 1]);
  return total;
}

export function NavigationMode({ waypoints, mode, onExit, osrmBaseUrl }: NavigationModeProps) {
  const mapRef = useRef<MapRef>(null);
  const base = osrmBaseUrl ?? "https://router.project-osrm.org";

  // Live position state (smoothed)
  const [pos, setPos] = useState<{ lng: number; lat: number } | null>(null);
  const smoothRef = useRef<{ lng: number; lat: number } | null>(null);

  // Heading
  const headingRef = useRef(0);

  // GPS metadata
  const [speed, setSpeed] = useState<number | null>(null);
  const [distRem, setDistRem] = useState<number | null>(null);

  // Compass state
  const [compassOn, setCompassOn] = useState(false);
  const [compassAvail, setCompassAvail] = useState(true);
  const compassCleanup = useRef<(() => void) | null>(null);

  // Route (fetched from current GPS → waypoints)
  const [routeCoords, setRouteCoords] = useState<[number, number][]>([]);
  const [routeLoading, setRouteLoading] = useState(false);

  // Off-route / rerouting
  const [isOffRoute, setIsOffRoute] = useState(false);
  const [isRerouting, setIsRerouting] = useState(false);
  const rerouteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reroutingRef = useRef(false);
  // Keep route coords in a ref so GPS closure always reads latest without re-registering watchPosition
  const routeCoordsRef = useRef<[number, number][]>([]);

  // ── Route GeoJSON for display ───────────────────────────────────
  const routeGeoJSON = useMemo<GeoJSON.FeatureCollection>(() => ({
    type: "FeatureCollection",
    features: routeCoords.length > 1
      ? [{ type: "Feature", geometry: { type: "LineString", coordinates: routeCoords }, properties: {} }]
      : [],
  }), [routeCoords]);

  // ── Fetch route from a position through waypoints ───────────────
  const fetchRoute = useCallback(async (from: [number, number]) => {
    if (waypoints.length === 0) return;
    setRouteLoading(true);
    try {
      // Build waypoint string: from;wp1;wp2;...;dest
      const allPts = [from, ...waypoints.map((w): [number, number] => [w.lng, w.lat])];
      const coords = allPts.map(([lng, lat]) => `${lng},${lat}`).join(";");
      const url = `${base}/route/v1/driving/${coords}?overview=full&geometries=geojson`;
      const data = await fetch(url).then((r) => r.json());
      if (data.routes?.[0]?.geometry?.coordinates) {
        const coords = data.routes[0].geometry.coordinates as [number, number][];
        setRouteCoords(coords);
        routeCoordsRef.current = coords; // keep ref in sync
        setIsOffRoute(false);
      }
    } catch {
      // OSRM failed — fall back to straight segments
      const pts: [number, number][] = [from, ...waypoints.map((w): [number, number] => [w.lng, w.lat])];
      setRouteCoords(pts);
    } finally {
      setRouteLoading(false);
    }
  }, [waypoints, base]);

  // ── GPS tracking ────────────────────────────────────────────────
  useEffect(() => {
    if (!navigator.geolocation) return;
    let gotFirstFix = false;

    const watchId = navigator.geolocation.watchPosition(
      (gpsPos) => {
        const rawLng = gpsPos.coords.longitude;
        const rawLat = gpsPos.coords.latitude;

        // EMA smooth
        const prev = smoothRef.current;
        const smoothLng = prev ? prev.lng * (1 - GPS_ALPHA) + rawLng * GPS_ALPHA : rawLng;
        const smoothLat = prev ? prev.lat * (1 - GPS_ALPHA) + rawLat * GPS_ALPHA : rawLat;
        smoothRef.current = { lng: smoothLng, lat: smoothLat };
        setPos({ lng: smoothLng, lat: smoothLat });

        // Speed km/h
        if (gpsPos.coords.speed != null && gpsPos.coords.speed >= 0) {
          setSpeed(Math.round(gpsPos.coords.speed * 3.6));
        }

        // GPS heading fallback (only when compass not active and device is moving)
        if (!compassOn && gpsPos.coords.heading != null && !isNaN(gpsPos.coords.heading)) {
          const h = smoothAngle(headingRef.current, gpsPos.coords.heading, 0.5);
          headingRef.current = h;
          mapRef.current?.getMap().easeTo({ bearing: h, duration: 500 });
        }

        // First fix: fetch route and fly map there
        if (!gotFirstFix) {
          gotFirstFix = true;
          fetchRoute([smoothLng, smoothLat]);
          mapRef.current?.getMap().flyTo({
            center: [smoothLng, smoothLat],
            zoom: 17, pitch: 62,
            duration: 1500,
          });
        } else {
          // Smooth follow
          mapRef.current?.getMap().easeTo({
            center: [smoothLng, smoothLat],
            zoom: 17, pitch: 62,
            duration: 800, easing: (t) => t,
          });
        }

        // Off-route detection — use ref so we never re-register watchPosition when route updates
        const currentRoute = routeCoordsRef.current;
        if (currentRoute.length > 1) {
          const d = distToPolyline([smoothLng, smoothLat], currentRoute);
          if (d > 150) { // 150m threshold — tolerant of GPS jitter on desktop/browser
            setIsOffRoute(true);
            if (!reroutingRef.current) {
              if (rerouteTimer.current) clearTimeout(rerouteTimer.current);
              rerouteTimer.current = setTimeout(async () => {
                if (reroutingRef.current) return;
                reroutingRef.current = true;
                setIsRerouting(true);
                await fetchRoute([smoothLng, smoothLat]);
                setIsRerouting(false);
                reroutingRef.current = false;
              }, 5000); // 5s debounce — prevents spam on GPS drift
            }
          } else {
            setIsOffRoute(false);
            if (rerouteTimer.current) clearTimeout(rerouteTimer.current);
          }
          setDistRem(distRemaining([smoothLng, smoothLat], currentRoute));
        }
      },
      (err) => console.warn("[Nav GPS]", err.message),
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
      if (rerouteTimer.current) clearTimeout(rerouteTimer.current);
    };
  }, [compassOn, fetchRoute]); // ← routeCoords intentionally EXCLUDED — read via routeCoordsRef instead

  // ── Compass ─────────────────────────────────────────────────────
  const enableCompass = useCallback(async () => {
    // iOS requires tap-triggered permission request
    type DOEWithPerm = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> };
    if (typeof (DeviceOrientationEvent as DOEWithPerm).requestPermission === "function") {
      try {
        const res = await (DeviceOrientationEvent as DOEWithPerm).requestPermission!();
        if (res !== "granted") { setCompassAvail(false); return; }
      } catch { setCompassAvail(false); return; }
    }

    const handler = (e: DeviceOrientationEvent) => {
      let deg = 0;
      // iOS Safari: webkitCompassHeading is clockwise from magnetic north
      const wch = (e as DeviceOrientationEvent & { webkitCompassHeading?: number }).webkitCompassHeading;
      if (wch != null) {
        deg = wch;
      } else if (e.alpha != null) {
        // Android: alpha counts CCW, convert to CW
        deg = (360 - e.alpha + 360) % 360;
      }

      const h = smoothAngle(headingRef.current, deg, HDG_ALPHA);
      headingRef.current = h;
      // Rotate map directly — no React re-render needed
      mapRef.current?.getMap().easeTo({ bearing: h, duration: 100, easing: (t) => t });
    };

    window.addEventListener("deviceorientationabsolute", handler as EventListener);
    window.addEventListener("deviceorientation", handler as EventListener);
    setCompassOn(true);
    compassCleanup.current = () => {
      window.removeEventListener("deviceorientationabsolute", handler as EventListener);
      window.removeEventListener("deviceorientation", handler as EventListener);
    };
  }, []);

  useEffect(() => () => { compassCleanup.current?.(); }, []);

  // Format metres: "120 m" or "3.2 km"
  const fmt = (m: number) => m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m)} m`;

  const initLng = waypoints[0]?.lng ?? 77.2;
  const initLat = waypoints[0]?.lat ?? 28.6;

  return (
    <div className="fixed inset-0 z-[9999] bg-black" style={{ touchAction: "none" }}>
      {/* ── Map ──────────────────────────────────────────────── */}
      <Map
        ref={mapRef}
        initialViewState={{ longitude: initLng, latitude: initLat, zoom: 15, pitch: 62, bearing: 0 }}
        mapStyle={CARTO_GL_STYLES.dark}
        attributionControl={false}
        style={{ width: "100%", height: "100%" }}
      >
        {/* Route line */}
        {routeCoords.length > 1 && (
          <Source type="geojson" data={routeGeoJSON}>
            <Layer id="nav-casing" type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{ "line-color": "#1d4ed8", "line-width": 12, "line-opacity": 0.45 }} />
            <Layer id="nav-line" type="line"
              layout={{ "line-cap": "round", "line-join": "round" }}
              paint={{ "line-color": "#60a5fa", "line-width": 7 }} />
          </Source>
        )}

        {/* Waypoint labels */}
        {waypoints.map((wp, i) => (
          <Marker key={wp.id} longitude={wp.lng} latitude={wp.lat} anchor="center">
            <div className="w-7 h-7 rounded-full bg-white border-[3px] border-blue-500 flex items-center justify-center text-[11px] font-bold text-blue-700 shadow-lg">
              {i === 0 ? "A" : i === waypoints.length - 1 ? "B" : i + 1}
            </div>
          </Marker>
        ))}

        {/* ── Vehicle at live GPS position ── */}
        {pos && (
          <Marker longitude={pos.lng} latitude={pos.lat} anchor="center">
            {/*
              Map bearing = heading, so the map rotates to keep user's direction "up".
              The VehicleIcon is drawn pointing UP in SVG coords → it always faces
              the direction of travel without any extra CSS rotation.
            */}
            <div style={{ filter: "drop-shadow(0 4px 14px rgba(0,0,0,0.75))" }}>
              <VehicleIcon mode={mode} size={32} />
            </div>
          </Marker>
        )}
      </Map>

      {/* ── Rerouting / off-route banner ────────────────────── */}
      {(isOffRoute || isRerouting || routeLoading) && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-10 pointer-events-none">
          <div className={`flex items-center gap-2 px-5 py-3 rounded-2xl shadow-2xl text-sm font-bold ${
            isRerouting || routeLoading
              ? "bg-amber-500 text-white"
              : "bg-red-600 text-white"
          }`}>
            {(isRerouting || routeLoading)
              ? <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> Rerouting…</>
              : <><span>⚠️</span> Off route — recalculating</>}
          </div>
        </div>
      )}

      {/* ── Exit button ─────────────────────────────────────── */}
      <div className="absolute top-4 left-4 z-10">
        <button
          onClick={onExit}
          className="flex items-center gap-1.5 bg-gray-900/90 backdrop-blur-sm text-white px-4 py-2.5 rounded-xl shadow-xl border border-white/10 text-sm font-semibold hover:bg-gray-800 transition"
        >
          ← End Navigation
        </button>
      </div>

      {/* ── Compass button ──────────────────────────────────── */}
      <div className="absolute top-4 right-4 z-10">
        {!compassOn && compassAvail && (
          <button
            onClick={enableCompass}
            className="flex items-center gap-1.5 bg-blue-600/90 backdrop-blur-sm text-white px-3 py-2.5 rounded-xl shadow-xl border border-blue-500/40 text-sm font-semibold hover:bg-blue-500 transition"
          >
            🧭 Enable Compass
          </button>
        )}
        {compassOn && (
          <div className="bg-black/60 backdrop-blur-sm text-green-400 px-3 py-2 rounded-xl text-xs font-semibold border border-green-500/30 flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" /> Live Compass
          </div>
        )}
        {!compassAvail && (
          <div className="bg-black/60 backdrop-blur-sm text-gray-400 px-3 py-2 rounded-xl text-xs border border-gray-600/30">
            Compass unavailable
          </div>
        )}
      </div>

      {/* ── Bottom HUD ──────────────────────────────────────── */}
      <div className="absolute bottom-0 left-0 right-0 z-10 px-4 pb-6">
        <div className="bg-gray-900/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/10 px-6 py-4">
          <div className="flex items-center justify-between">
            {/* Speed */}
            <div className="text-center min-w-[64px]">
              <p className="text-3xl font-bold text-white tabular-nums leading-none">
                {speed != null ? speed : "—"}
              </p>
              <p className="text-xs text-gray-400 mt-1">km/h</p>
            </div>

            {/* Vehicle icon + mode label */}
            <div className="flex flex-col items-center gap-1 opacity-80">
              <VehicleIcon mode={mode} size={26} />
              <p className="text-[10px] text-gray-400 capitalize">{mode}</p>
            </div>

            {/* Distance remaining */}
            <div className="text-center min-w-[80px]">
              <p className="text-2xl font-bold text-blue-400 tabular-nums leading-none">
                {distRem != null ? fmt(distRem) : "—"}
              </p>
              <p className="text-xs text-gray-400 mt-1">remaining</p>
            </div>
          </div>
        </div>
      </div>

      {/* Attribution */}
      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[9px] text-white/20 pointer-events-none z-10 whitespace-nowrap">
        © OpenStreetMap contributors, © CARTO
      </div>
    </div>
  );
}
