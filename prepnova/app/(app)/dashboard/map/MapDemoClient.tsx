"use client";

import { useState, useEffect, useRef } from "react";
import { MapView } from "@/components/map";
import { RouteOptimizer } from "@/components/map/RouteOptimizer";
import { themes } from "@/lib/map/themes";
import type { MapPoint, MapRouteDefinition, MapTheme } from "@/lib/map/types";

const RURAL_HUB_POINTS: MapPoint[] = [
  { id: "kv-barwani", lat: 22.0339, lng: 74.9006, label: "KV Barwani (PrepNova Origin)", type: "kv", description: "Kendriya Vidyalaya Barwani, Bhopal Region — Home of Team PrepNova", metadata: { Region: "Bhopal", OfflineAI: "Enabled" } },
  { id: "bawangaja-hub", lat: 21.9333, lng: 74.9200, label: "Bawangaja Rural Study Hub", type: "rural", description: "Community offline study & Ollama access point for rural learners", metadata: { District: "Barwani", Access: "Free" } },
  { id: "khargone-hub", lat: 21.8231, lng: 75.6102, label: "Khargone Digital Learning Center", type: "hub", description: "Shared local server hosting offline mock tests & NCERT notes", metadata: { District: "Khargone", Nodes: 12 } },
  { id: "indore-hub", lat: 22.7196, lng: 75.8577, label: "Indore STEM Resource Hub", type: "kv", description: "KV & regional competitive exam mentoring cluster", metadata: { Exams: "JEE / NEET" } },
  { id: "bhopal-kvs", lat: 23.2599, lng: 77.4126, label: "KVS Regional Office Bhopal", type: "kv", description: "Bhopal Region academic & digital learning hub", metadata: { Region: "Bhopal" } },
  { id: "iit-delhi", lat: 28.5450, lng: 77.1926, label: "IIT Delhi — AI VidyaSetu Hub", type: "iit", description: "Where PrepNova won 2nd Runner-Up nationwide in Jan 2026", metadata: { Award: "2nd Runner-Up" } },
];
const RURAL_HUB_ROUTES: MapRouteDefinition[] = [
  { from: RURAL_HUB_POINTS[0], to: RURAL_HUB_POINTS[3] },
  { from: RURAL_HUB_POINTS[3], to: RURAL_HUB_POINTS[4] },
];

const EXAM_CENTER_POINTS: MapPoint[] = [
  { id: "nta-indore", lat: 22.7533, lng: 75.8937, label: "NTA iON Digital Zone, Indore", type: "center", description: "Primary JEE Mains & GATE computer-based test center for Malwa/Nimar", metadata: { Exams: "JEE / GATE", Capacity: 1200 } },
  { id: "nta-bhopal", lat: 23.2156, lng: 77.4305, label: "Bhopal Exam Center Cluster", type: "center", description: "JEE, NEET & CLAT test centers near Habibganj", metadata: { Exams: "JEE / NEET / CLAT" } },
  { id: "indore-bus", lat: 22.7244, lng: 75.8839, label: "Sarwate Bus Stand (Barwani Route)", type: "transit", description: "Direct overnight & morning buses for rural students arriving for exams", metadata: { Connectivity: "Barwani / Dhar" } },
  { id: "student-stay-indore", lat: 22.7100, lng: 75.8650, label: "Student Dharamshala & Stay", type: "hostel", description: "Low-cost overnight stay near exam transit hubs", metadata: { Cost: "₹150–300/night" } },
  { id: "ujjain-center", lat: 23.1765, lng: 75.7885, label: "Ujjain Engineering Exam Center", type: "center", description: "Regional NEET & JEE center", metadata: { City: "Ujjain" } },
];
const EXAM_CENTER_ROUTES: MapRouteDefinition[] = [
  { from: EXAM_CENTER_POINTS[2], to: EXAM_CENTER_POINTS[0] },
  { from: EXAM_CENTER_POINTS[3], to: EXAM_CENTER_POINTS[0] },
];

const LIBRARY_POINTS: MapPoint[] = [
  { id: "barwani-lib", lat: 22.0365, lng: 74.9040, label: "Barwani District Public Library", type: "library", description: "Free quiet reading hall & NCERT reference section", metadata: { Entry: "Free" } },
  { id: "bhopal-science", lat: 23.2350, lng: 77.3990, label: "Regional Science Centre, Bhopal", type: "lab", description: "Hands-on physics, optics & STEM innovation exhibits", metadata: { Category: "STEM Lab" } },
  { id: "dst-inspire", lat: 28.5405, lng: 77.1855, label: "DST INSPIRE Innovation Node, Delhi", type: "landmark", description: "Supporting student grassroots innovations across India", metadata: { Program: "INSPIRE-MANAK" } },
  { id: "indore-lib", lat: 22.7177, lng: 75.8545, label: "Ahilya Central Library, Indore", type: "library", description: "Competitive exam archives & free study desks", metadata: { Timings: "8 AM – 8 PM" } },
];
const LIBRARY_ROUTES: MapRouteDefinition[] = [
  { from: LIBRARY_POINTS[0], to: LIBRARY_POINTS[3] },
];

interface DemoTab {
  key: string;
  theme: MapTheme;
  points: MapPoint[];
  routes: MapRouteDefinition[];
  center?: [number, number];
  zoom?: number;
}

const TABS: DemoTab[] = [
  { key: "ruralHubs", theme: themes.ruralHubs, points: RURAL_HUB_POINTS, routes: RURAL_HUB_ROUTES, center: [75.8577, 22.7196], zoom: 6 },
  { key: "examCenters", theme: themes.examCenters, points: EXAM_CENTER_POINTS, routes: EXAM_CENTER_ROUTES, center: [75.8577, 22.7196], zoom: 7 },
  { key: "libraries", theme: themes.libraries, points: LIBRARY_POINTS, routes: LIBRARY_ROUTES, center: [76.5, 23.5], zoom: 5 },
];

export function MapDemoClient() {
  const [activeKey, setActiveKey] = useState("ruralHubs");
  const [selectedPoint, setSelectedPoint] = useState<MapPoint | null>(null);
  const [optimizerOpen, setOptimizerOpen] = useState(false);
  const [loadedTrip, setLoadedTrip] = useState<{ waypoints: MapPoint[]; themeId: string; name: string } | null>(null);
  const topRef = useRef<HTMLDivElement>(null);

  const active = TABS.find((t) => t.key === activeKey) ?? TABS[0];

  useEffect(() => {
    const handler = (e: Event) => {
      const trip = (e as CustomEvent).detail as { waypoints: MapPoint[]; themeId: string; name: string };
      setLoadedTrip(trip);
      setOptimizerOpen(true);
      setSelectedPoint(null);
      setTimeout(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
    };
    window.addEventListener("trip-open", handler);
    return () => window.removeEventListener("trip-open", handler);
  }, []);

  return (
    <div ref={topRef} className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((tab) => {
          const isActive = tab.key === activeKey;
          return (
            <button
              key={tab.key}
              onClick={() => {
                setActiveKey(tab.key);
                setSelectedPoint(null);
                setOptimizerOpen(false);
                setLoadedTrip(null);
              }}
              className="px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 border"
              style={
                isActive
                  ? {
                      backgroundColor: tab.theme.accentColor,
                      borderColor: tab.theme.accentColor,
                      color: "#fff",
                      boxShadow: `0 4px 15px ${tab.theme.accentColor}40`,
                    }
                  : {
                      backgroundColor: "transparent",
                      borderColor: `${tab.theme.accentColor}40`,
                      color: tab.theme.accentColor,
                    }
              }
            >
              {tab.theme.displayName}
            </button>
          );
        })}

        <button
          onClick={() => {
            setOptimizerOpen((o) => !o);
            setSelectedPoint(null);
          }}
          className="ml-auto flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white transition-all duration-200"
          style={
            optimizerOpen
              ? { background: "#374151" }
              : {
                  background: `linear-gradient(to right, ${active.theme.accentColor}, ${active.theme.routeColor})`,
                  boxShadow: `0 4px 14px ${active.theme.accentColor}40`,
                }
          }
        >
          {optimizerOpen ? "← Back to Map" : "🗺️ Plan Exam Route"}
        </button>
      </div>

      {optimizerOpen ? (
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-lg font-bold" style={{ color: active.theme.accentColor }}>
              🗺️ Exam Center &amp; Hub Route Planner
            </span>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {loadedTrip ? `📂 ${loadedTrip.name}` : `— ${active.theme.tagline}`}
            </span>
            {loadedTrip && (
              <button
                onClick={() => setLoadedTrip(null)}
                className="ml-2 text-xs text-gray-400 hover:text-gray-600 border border-gray-300 dark:border-gray-600 rounded-lg px-2 py-0.5 transition-all"
              >
                ✕ Clear loaded trip
              </button>
            )}
          </div>
          <RouteOptimizer
            key={loadedTrip ? `trip-${loadedTrip.name}` : activeKey}
            points={loadedTrip ? [] : active.points}
            theme={
              loadedTrip
                ? (Object.values(themes).find((t) => t.id === loadedTrip.themeId) ?? active.theme)
                : active.theme
            }
            center={loadedTrip ? undefined : active.center}
            height="590px"
            onClose={() => {
              setOptimizerOpen(false);
              setLoadedTrip(null);
            }}
            initialWaypoints={loadedTrip?.waypoints}
          />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h2 className="text-xl font-bold" style={{ color: active.theme.accentColor }}>
                {active.theme.displayName}
              </h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">{active.theme.tagline}</p>
            </div>
            <div className="flex gap-3 text-sm text-gray-500 dark:text-gray-400">
              <span>
                <strong className="text-gray-800 dark:text-gray-200">{active.points.length}</strong> hubs
              </span>
              <span>
                <strong className="text-gray-800 dark:text-gray-200">{active.routes.length}</strong> routes
              </span>
            </div>
          </div>

          <MapView
            key={activeKey}
            theme={active.theme}
            points={active.points}
            routes={active.routes}
            center={active.center}
            zoom={active.zoom}
            height="520px"
            showLegend
            onPointClick={setSelectedPoint}
            onDeselect={() => setSelectedPoint(null)}
          />

          {selectedPoint && (
            <div
              className="rounded-xl border p-4"
              style={{
                borderColor: `${active.theme.accentColor}30`,
                backgroundColor: `${active.theme.accentColor}08`,
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <span
                    className="text-xs font-semibold uppercase tracking-wide"
                    style={{ color: active.theme.accentColor }}
                  >
                    {active.theme.markerTypes[selectedPoint.type]?.label ?? selectedPoint.type}
                  </span>
                  <h3 className="text-base font-bold text-gray-900 dark:text-gray-100 mt-0.5">
                    {selectedPoint.label}
                  </h3>
                  {selectedPoint.description && (
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                      {selectedPoint.description}
                    </p>
                  )}
                  {selectedPoint.metadata && Object.keys(selectedPoint.metadata).length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {Object.entries(selectedPoint.metadata).map(([k, v]) => (
                        <span
                          key={k}
                          className="px-3 py-1 rounded-full border text-xs font-medium"
                          style={{
                            borderColor: `${active.theme.accentColor}30`,
                            color: active.theme.accentColor,
                          }}
                        >
                          {k}: {String(v)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedPoint(null);
                  }}
                  className="flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700 hover:text-gray-700 transition-all text-lg"
                  aria-label="Close"
                >
                  ×
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { icon: "🏫", title: "Rural Study Hubs", body: "Find KVs & community centers running offline PrepNova servers." },
              { icon: "📝", title: "Exam Center Routes", body: "Plan optimal transit paths from small towns to NTA test centers." },
              { icon: "📡", title: "Live GPS Location", body: "Track your live location relative to libraries and transit hubs." },
              { icon: "💾", title: "Save Exam Trips", body: "Save your travel plan to revisit before exam day." },
            ].map((f) => (
              <div
                key={f.title}
                className="rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-3.5 shadow-sm"
              >
                <div className="text-xl mb-1.5">{f.icon}</div>
                <p className="text-xs font-semibold text-gray-800 dark:text-gray-200 mb-1">
                  {f.title}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-gray-400 leading-relaxed">
                  {f.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
