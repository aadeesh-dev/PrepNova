"use client";

// maplibre-gl CSS is imported by app/(app)/dashboard/map/layout.tsx

import { useRef, useCallback, useMemo, useState, useEffect, startTransition } from "react";
import { useTheme } from "next-themes";

import Map, { Marker, NavigationControl, Source, Layer } from "react-map-gl/maplibre";
import type { MapRef, MapLayerMouseEvent } from "react-map-gl/maplibre";
import type { LngLatBoundsLike } from "maplibre-gl";

import { MapPin } from "./MapPin";
import { MapRoute } from "./MapRoute";
import { MapLegend } from "./MapLegend";
import { MapSearchBar } from "./MapSearchBar";
import { getBasemapStyle, type BasemapStyleMode } from "@/lib/map/styles";
import type { MapViewProps, MapPoint } from "@/lib/map/types";

interface UserLoc { lng: number; lat: number; }

type MapStyle = BasemapStyleMode;
type ViewMode = "markers" | "heatmap" | "clusters";

const STYLE_CYCLE: MapStyle[] = ["light", "dark", "satellite"];
const STYLE_ICON: Record<MapStyle, string> = { light: "🌙", dark: "🛰️", satellite: "☀️" };
const STYLE_LABEL: Record<MapStyle, string> = { light: "Dark Mode", dark: "Satellite", satellite: "Light Mode" };

const BTN =
  "w-8 h-8 rounded-lg flex items-center justify-center text-sm transition-all duration-150 " +
  "bg-white/90 dark:bg-gray-800/90 text-gray-700 dark:text-gray-200 " +
  "hover:bg-white dark:hover:bg-gray-700 shadow border border-gray-200/60 dark:border-gray-600/60";

export function MapViewClient({
  points,
  theme,
  routes = [],
  center,
  zoom,
  height = "500px",
  showLegend = true,
  onPointClick,
  onDeselect,
  onMapClick,
  osrmBaseUrl,
}: MapViewProps) {
  const mapRef = useRef<MapRef>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const watchIdRef = useRef<number | null>(null);
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [mapStyle, setMapStyle] = useState<MapStyle>("light");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [tracking, setTracking] = useState(false);
  const [userLoc, setUserLoc] = useState<UserLoc | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("markers");
  const [showLayerPanel, setShowLayerPanel] = useState(false);

  useEffect(() => { startTransition(() => setMounted(true)); }, []);

  // Sync map basemap with site light/dark theme (unless user explicitly switched to satellite)
  useEffect(() => {
    if (!resolvedTheme) return;
    startTransition(() => {
      setMapStyle((prev) => (prev === "satellite" ? prev : resolvedTheme === "dark" ? "dark" : "light"));
    });
  }, [resolvedTheme]);

  useEffect(() => () => {
    if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
  }, []);

  const fitBounds = useCallback(() => {
    if (!mapRef.current || points.length === 0) return;
    if (points.length === 1) {
      mapRef.current.flyTo({ center: [points[0].lng, points[0].lat], zoom: 13, duration: 800 });
      return;
    }
    const lngs = points.map((p) => p.lng);
    const lats = points.map((p) => p.lat);
    const bounds: LngLatBoundsLike = [
      [Math.min(...lngs), Math.min(...lats)],
      [Math.max(...lngs), Math.max(...lats)],
    ];
    mapRef.current.fitBounds(bounds, { padding: 80, duration: 800, maxZoom: 14 });
  }, [points]);

  const onMapLoad = useCallback(() => {
    if (!center) fitBounds();
    else mapRef.current?.flyTo({ center, zoom: zoom ?? 10, duration: 0 });
  }, [center, zoom, fitBounds]);

  const handleLocate = useCallback(() => {
    if (tracking) {
      if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
      setTracking(false);
      setUserLoc(null);
      return;
    }
    if (!navigator.geolocation) return;
    setTracking(true);
    let firstFix = true;
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const loc = { lng: pos.coords.longitude, lat: pos.coords.latitude };
        setUserLoc(loc);
        if (firstFix && mapRef.current) {
          firstFix = false;
          mapRef.current.flyTo({ center: [loc.lng, loc.lat], zoom: 14, duration: 800 });
        }
      },
      (err) => { console.warn("[Locate]", err.message); setTracking(false); },
      { enableHighAccuracy: true, maximumAge: 5000 }
    );
  }, [tracking]);

  const handleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const cycleStyle = () => {
    setMapStyle((s) => STYLE_CYCLE[(STYLE_CYCLE.indexOf(s) + 1) % STYLE_CYCLE.length]);
  };

  const handleMapClick = useCallback(
    (e: MapLayerMouseEvent) => {
      if ((e.features ?? []).length === 0) {
        onDeselect?.();
        onMapClick?.([e.lngLat.lng, e.lngLat.lat]);
      }
    },
    [onDeselect, onMapClick]
  );

  const handlePointClick = useCallback(
    (point: MapPoint) => {
      onPointClick?.(point);
      mapRef.current?.flyTo({
        center: [point.lng, point.lat],
        zoom: Math.max(mapRef.current.getZoom(), 13),
        duration: 600,
      });
    },
    [onPointClick]
  );

  const typeCounts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const p of points) c[p.type] = (c[p.type] ?? 0) + 1;
    return c;
  }, [points]);

  // GeoJSON representation of theme points (for heatmap & clusters)
  const geojsonPoints = useMemo<GeoJSON.FeatureCollection>(() => ({
    type: "FeatureCollection",
    features: points.map((p) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [p.lng, p.lat] },
      properties: { id: p.id, label: p.label, type: p.type },
    })),
  }), [points]);

  if (!mounted) {
    return (
      <div
        className="relative w-full rounded-xl overflow-hidden bg-gray-100 dark:bg-gray-800 flex items-center justify-center"
        style={{ height }}
      >
        <div className="text-center space-y-2">
          <div className="text-3xl animate-bounce">🗺️</div>
          <p className="text-sm text-gray-400">Initialising map…</p>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative w-full rounded-xl overflow-hidden" style={{ height }}>
      <Map
        ref={mapRef}
        initialViewState={{
          longitude: center?.[0] ?? 0,
          latitude: center?.[1] ?? 20,
          zoom: center ? (zoom ?? 10) : 2,
        }}
        mapStyle={getBasemapStyle(mapStyle)}
        onLoad={onMapLoad}
        onClick={handleMapClick}
        attributionControl={false}
        style={{ width: "100%", height: "100%" }}
      >
        <NavigationControl position="top-right" showCompass={false} />

        {/* ── Routes ── */}
        {routes.map((route, i) => (
          <MapRoute
            key={`${route.from.id}-${route.to.id}-${i}`}
            route={route}
            theme={theme}
            index={i}
            osrmBaseUrl={osrmBaseUrl}
          />
        ))}

        {/* ── Heatmap layer ── */}
        {viewMode === "heatmap" && points.length > 0 && (
          <Source id="heatmap-src" type="geojson" data={geojsonPoints}>
            <Layer
              id="heatmap-glow"
              type="heatmap"
              paint={{
                "heatmap-weight": 1,
                "heatmap-intensity": 1.5,
                "heatmap-color": [
                  "interpolate", ["linear"], ["heatmap-density"],
                  0,   "rgba(0,0,255,0)",
                  0.2, "rgba(0,100,255,0.6)",
                  0.4, "rgba(0,200,200,0.7)",
                  0.6, "rgba(100,255,100,0.8)",
                  0.8, "rgba(255,200,0,0.9)",
                  1,   "rgba(255,50,0,1)",
                ],
                "heatmap-radius": 40,
                "heatmap-opacity": 0.85,
              }}
            />
          </Source>
        )}

        {/* ── Cluster layer ── */}
        {viewMode === "clusters" && points.length > 0 && (
          <Source
            id="cluster-src"
            type="geojson"
            data={geojsonPoints}
            cluster
            clusterMaxZoom={13}
            clusterRadius={55}
          >
            {/* Cluster circles */}
            <Layer
              id="clusters-circle"
              type="circle"
              filter={["has", "point_count"]}
              paint={{
                "circle-color": [
                  "step", ["get", "point_count"],
                  theme.accentColor,   3,
                  theme.routeColor,    8,
                  "#f97316",
                ],
                "circle-radius": ["step", ["get", "point_count"], 22, 3, 32, 8, 44],
                "circle-opacity": 0.88,
                "circle-stroke-width": 3,
                "circle-stroke-color": "rgba(255,255,255,0.4)",
              }}
            />
            {/* Unclustered individual points */}
            <Layer
              id="unclustered-point"
              type="circle"
              filter={["!", ["has", "point_count"]]}
              paint={{
                "circle-color": theme.accentColor,
                "circle-radius": 7,
                "circle-stroke-width": 2,
                "circle-stroke-color": "#fff",
                "circle-opacity": 0.9,
              }}
            />
          </Source>
        )}

        {/* ── Standard markers — hidden in heatmap/cluster mode ── */}
        {viewMode === "markers" && points.map((point) => (
          <MapPin
            key={point.id}
            point={point}
            theme={theme}
            onClick={handlePointClick}
            onDeselect={onDeselect}
          />
        ))}

        {/* Live location pulsing dot */}
        {userLoc && (
          <Marker longitude={userLoc.lng} latitude={userLoc.lat} anchor="center">
            <div className="relative flex items-center justify-center">
              <div className="absolute w-10 h-10 rounded-full bg-blue-400 opacity-30 animate-ping" />
              <div className="w-4 h-4 rounded-full bg-blue-500 border-2 border-white shadow-lg" />
            </div>
          </Marker>
        )}
      </Map>

      {/* ── Custom controls — top-left column ────────────────── */}
      <div className="absolute top-2.5 left-2.5 z-10 flex flex-col gap-1.5">
        <button className={BTN} onClick={fitBounds} title="Fit all markers">⊡</button>
        <button
          className={`${BTN} ${tracking ? "!bg-blue-600 !text-white !border-blue-500" : ""}`}
          onClick={handleLocate}
          title={tracking ? "Stop tracking" : "My location"}
        >
          {tracking ? "📡" : "◎"}
        </button>
        {/* Cycle: light → dark → satellite → light */}
        <button className={`${BTN} ${mapStyle === "satellite" ? "!bg-gray-800 !text-white" : ""}`} onClick={cycleStyle} title={STYLE_LABEL[mapStyle]}>
          {STYLE_ICON[mapStyle]}
        </button>
        <button className={BTN} onClick={handleFullscreen} title="Fullscreen">
          {isFullscreen ? "⊠" : "⛶"}
        </button>

        {/* Layer toggle button */}
        <button
          className={`${BTN} ${showLayerPanel ? "!bg-violet-600 !text-white !border-violet-500" : ""}`}
          onClick={() => setShowLayerPanel((v) => !v)}
          title="Layers"
        >
          🗂️
        </button>
      </div>

      {/* ── Glassmorphism Layer Panel ─────────────────────────── */}
      {showLayerPanel && (
        <div className="absolute top-2.5 left-12 z-20 bg-white/85 dark:bg-gray-900/85 backdrop-blur-xl rounded-2xl shadow-2xl border border-white/40 dark:border-gray-700/60 p-3 min-w-[160px]">
          <p className="text-[9px] font-bold text-gray-400 uppercase tracking-widest mb-2.5">Map Layers</p>
          {(
            [
              { key: "markers", label: "Markers", icon: "📍", desc: "Interactive pins" },
              { key: "heatmap", label: "Heatmap", icon: "🔥", desc: "Density overlay" },
              { key: "clusters", label: "Clusters", icon: "🔵", desc: "Grouped bubbles" },
            ] as { key: ViewMode; label: string; icon: string; desc: string }[]
          ).map((l) => (
            <button
              key={l.key}
              onClick={() => { setViewMode(l.key); setShowLayerPanel(false); }}
              className={`w-full flex items-center gap-2.5 px-2 py-2 rounded-xl text-left transition-all mb-1 last:mb-0 ${
                viewMode === l.key
                  ? "bg-violet-100 dark:bg-violet-900/50 border border-violet-300 dark:border-violet-700"
                  : "hover:bg-gray-100 dark:hover:bg-gray-800 border border-transparent"
              }`}
            >
              <span className="text-base flex-shrink-0">{l.icon}</span>
              <div>
                <p className="text-xs font-semibold text-gray-800 dark:text-gray-200 leading-none">{l.label}</p>
                <p className="text-[9px] text-gray-400 mt-0.5">{l.desc}</p>
              </div>
              {viewMode === l.key && (
                <span className="ml-auto text-violet-600 dark:text-violet-400 text-xs">✓</span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* ── Search bar — top-center ───────────────────────────── */}
      <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-10 w-72">
        <MapSearchBar
          dark={mapStyle === "dark" || mapStyle === "satellite"}
          placeholder="Search any place…"
          onSelect={({ lat, lng }) => {
            mapRef.current?.flyTo({ center: [lng, lat], zoom: 14, duration: 900 });
          }}
        />
      </div>

      {showLegend && <MapLegend theme={theme} counts={typeCounts} />}

      {/* Satellite attribution */}
      <div className="absolute bottom-1 right-2 text-[9px] text-white/40 pointer-events-none select-none">
        {mapStyle === "satellite" ? "© Esri, Maxar, Earthstar Geographics" : "© OpenStreetMap contributors, © CARTO"}
      </div>
    </div>
  );
}
