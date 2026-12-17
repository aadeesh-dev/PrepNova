"use client";

import { useEffect, useRef, useState, memo, startTransition } from "react";

import { Marker } from "react-map-gl/maplibre";
import type { OsrmGeometry } from "@/lib/map/types";

// ── Transport mode types ──────────────────────────────────────────────────────

export type TransportMode = "car" | "bike" | "bus" | "truck";

export const TRANSPORT_OPTIONS: {
  mode: TransportMode;
  label: string;
  icon: string;
  desc: string;
}[] = [
  { mode: "car",   label: "Car",   icon: "🚗", desc: "Personal vehicle" },
  { mode: "bike",  label: "Bike",  icon: "🏍️", desc: "Motorcycle / scooter" },
  { mode: "bus",   label: "Bus",   icon: "🚌", desc: "Public transit" },
  { mode: "truck", label: "Truck", icon: "🚛", desc: "Heavy vehicle" },
];

// ── Top-down SVG vehicle icons ────────────────────────────────────────────────
// All icons point NORTH (up = forward). We rotate them by bearing at runtime.

export function VehicleIcon({ mode, size = 36 }: { mode: TransportMode; size?: number }) {
  const s = size;
  if (mode === "car") return (
    <svg width={s} height={s * 1.7} viewBox="0 0 40 68" fill="none">
      {/* Body */}
      <rect x="6" y="14" width="28" height="40" rx="8" fill="#2563eb"/>
      {/* Cabin roof */}
      <rect x="10" y="18" width="20" height="22" rx="4" fill="#60a5fa"/>
      {/* Front windshield */}
      <rect x="11" y="18" width="18" height="10" rx="3" fill="#bfdbfe"/>
      {/* Headlights */}
      <rect x="8" y="12" width="8" height="4" rx="2" fill="#fde68a"/>
      <rect x="24" y="12" width="8" height="4" rx="2" fill="#fde68a"/>
      {/* Tail lights */}
      <rect x="8" y="52" width="8" height="4" rx="2" fill="#fca5a5"/>
      <rect x="24" y="52" width="8" height="4" rx="2" fill="#fca5a5"/>
      {/* Wheels */}
      <rect x="2" y="16" width="6" height="12" rx="3" fill="#1e293b"/>
      <rect x="32" y="16" width="6" height="12" rx="3" fill="#1e293b"/>
      <rect x="2" y="40" width="6" height="12" rx="3" fill="#1e293b"/>
      <rect x="32" y="40" width="6" height="12" rx="3" fill="#1e293b"/>
    </svg>
  );

  if (mode === "bike") return (
    <svg width={s * 0.7} height={s * 1.7} viewBox="0 0 28 68" fill="none">
      {/* Body */}
      <rect x="8" y="18" width="12" height="32" rx="5" fill="#7c3aed"/>
      {/* Handlebar */}
      <rect x="4" y="16" width="20" height="4" rx="2" fill="#5b21b6"/>
      {/* Engine */}
      <rect x="9" y="30" width="10" height="8" rx="2" fill="#a78bfa"/>
      {/* Headlight */}
      <ellipse cx="14" cy="13" rx="5" ry="3" fill="#fde68a"/>
      {/* Tail */}
      <ellipse cx="14" cy="53" rx="4" ry="2" fill="#fca5a5"/>
      {/* Wheels */}
      <ellipse cx="14" cy="8" rx="8" ry="5" fill="none" stroke="#1e293b" strokeWidth="3"/>
      <ellipse cx="14" cy="60" rx="8" ry="5" fill="none" stroke="#1e293b" strokeWidth="3"/>
    </svg>
  );

  if (mode === "bus") return (
    <svg width={s} height={s * 2} viewBox="0 0 40 80" fill="none">
      {/* Body */}
      <rect x="4" y="8" width="32" height="64" rx="6" fill="#059669"/>
      {/* Windows row */}
      {[18, 28, 38, 48].map((y) => (
        <rect key={y} x="8" y={y} width="10" height="7" rx="2" fill="#a7f3d0"/>
      ))}
      {[18, 28, 38, 48].map((y) => (
        <rect key={y + 100} x="22" y={y} width="10" height="7" rx="2" fill="#a7f3d0"/>
      ))}
      {/* Headlights */}
      <rect x="8" y="6" width="10" height="4" rx="2" fill="#fde68a"/>
      <rect x="22" y="6" width="10" height="4" rx="2" fill="#fde68a"/>
      {/* Wheels */}
      <rect x="0" y="14" width="6" height="14" rx="3" fill="#1e293b"/>
      <rect x="34" y="14" width="6" height="14" rx="3" fill="#1e293b"/>
      <rect x="0" y="52" width="6" height="14" rx="3" fill="#1e293b"/>
      <rect x="34" y="52" width="6" height="14" rx="3" fill="#1e293b"/>
    </svg>
  );

  // truck
  return (
    <svg width={s * 1.1} height={s * 2} viewBox="0 0 44 80" fill="none">
      {/* Trailer */}
      <rect x="4" y="28" width="36" height="48" rx="4" fill="#dc2626"/>
      {/* Cab */}
      <rect x="6" y="8" width="32" height="22" rx="6" fill="#b91c1c"/>
      {/* Windshield */}
      <rect x="10" y="10" width="24" height="12" rx="3" fill="#fecaca"/>
      {/* Headlights */}
      <rect x="8" y="6" width="8" height="4" rx="2" fill="#fde68a"/>
      <rect x="28" y="6" width="8" height="4" rx="2" fill="#fde68a"/>
      {/* Wheels — 6 tyres */}
      <rect x="0" y="18" width="6" height="10" rx="3" fill="#1e293b"/>
      <rect x="38" y="18" width="6" height="10" rx="3" fill="#1e293b"/>
      <rect x="0" y="40" width="6" height="12" rx="3" fill="#1e293b"/>
      <rect x="38" y="40" width="6" height="12" rx="3" fill="#1e293b"/>
      <rect x="0" y="56" width="6" height="12" rx="3" fill="#1e293b"/>
      <rect x="38" y="56" width="6" height="12" rx="3" fill="#1e293b"/>
    </svg>
  );
}

// ── Transport mode selector modal ─────────────────────────────────────────────

interface ModeSelectorProps {
  onSelect: (mode: TransportMode) => void;
  onDismiss: () => void;
}

export function TransportModeSelector({ onSelect, onDismiss }: ModeSelectorProps) {
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm rounded-xl">
      <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-2xl border border-gray-200 dark:border-gray-700 p-6 w-72 mx-4">
        <p className="text-sm font-bold text-gray-900 dark:text-gray-100 mb-1">How are you travelling?</p>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">We&apos;ll show the right vehicle on your route</p>
        <div className="grid grid-cols-2 gap-2">
          {TRANSPORT_OPTIONS.map(({ mode, label, icon, desc }) => (
            <button
              key={mode}
              onClick={() => onSelect(mode)}
              className="flex flex-col items-center gap-2 p-4 rounded-xl border-2 border-gray-200 dark:border-gray-700 hover:border-blue-500 dark:hover:border-blue-500 hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-all group"
            >
              <span className="text-3xl group-hover:scale-110 transition-transform">{icon}</span>
              <div className="text-center">
                <p className="text-xs font-semibold text-gray-900 dark:text-gray-100">{label}</p>
                <p className="text-[9px] text-gray-400">{desc}</p>
              </div>
            </button>
          ))}
        </div>
        <button
          onClick={onDismiss}
          className="w-full mt-3 text-xs text-gray-400 hover:text-gray-600 transition-colors"
        >
          Skip — no vehicle animation
        </button>
      </div>
    </div>
  );
}

// ── Isolated AnimatedVehicle — owns its own state so parent NEVER re-renders ──

interface AnimatedVehicleProps {
  segments: OsrmGeometry[];
  mode: TransportMode;
}

function bearingDeg([lng1, lat1]: [number, number], [lng2, lat2]: [number, number]): number {
  const dLng = (lng2 - lng1) * (Math.PI / 180);
  const φ1 = lat1 * (Math.PI / 180);
  const φ2 = lat2 * (Math.PI / 180);
  const y = Math.sin(dLng) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(dLng);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

export const AnimatedVehicle = memo(function AnimatedVehicle({ segments, mode }: AnimatedVehicleProps) {
  const [pos, setPos] = useState<{ lng: number; lat: number; heading: number } | null>(null);
  const ref = useRef<{ step: number; coords: [number, number][]; timer: ReturnType<typeof setInterval> | null }>({ step: 0, coords: [], timer: null });

  useEffect(() => {
    if (ref.current.timer) clearInterval(ref.current.timer);
    if (segments.length === 0) { startTransition(() => setPos(null)); return; }

    const all = segments.flatMap((s) => s.coordinates as [number, number][]);
    if (all.length < 2) return;

    ref.current.coords = all;
    ref.current.step = 0;
    startTransition(() => setPos({ lng: all[0][0], lat: all[0][1], heading: bearingDeg(all[0], all[1]) }));

    ref.current.timer = setInterval(() => {
      const { step, coords } = ref.current;
      const next = (step + 1) % coords.length;
      ref.current.step = next;
      const nextNext = (next + 1) % coords.length;
      setPos({
        lng: coords[next][0],
        lat: coords[next][1],
        heading: bearingDeg(coords[next], coords[nextNext]),
      });
    }, 80);

    const currentRef = ref.current;
    return () => { if (currentRef.timer) clearInterval(currentRef.timer); };
  }, [segments]);

  if (!pos) return null;

  return (
    <Marker longitude={pos.lng} latitude={pos.lat} anchor="center">
      <div
        className="select-none pointer-events-none"
        style={{
          transform: `rotate(${pos.heading}deg)`,
          filter: "drop-shadow(0 3px 10px rgba(0,0,0,0.55))",
          // CSS transition only on transform — no opacity flicker
          transition: "transform 80ms linear",
          willChange: "transform",
        }}
      >
        <VehicleIcon mode={mode} size={30} />
      </div>
    </Marker>
  );
});
