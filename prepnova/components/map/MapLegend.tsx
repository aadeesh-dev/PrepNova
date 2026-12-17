"use client";

import type { MapTheme } from "@/lib/map/types";

interface MapLegendProps {
  theme: MapTheme;
  counts?: Record<string, number>;
}

/**
 * Auto-generated legend card driven entirely by theme.markerTypes.
 * Pass counts={} to show how many of each type is on the map.
 */
export function MapLegend({ theme, counts }: MapLegendProps) {
  const entries = Object.entries(theme.markerTypes);
  if (entries.length === 0) return null;

  return (
    <div
      className="absolute bottom-8 left-3 z-10 rounded-xl border border-white/20 shadow-xl overflow-hidden"
      style={{
        background: "rgba(15, 15, 20, 0.82)",
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
        minWidth: 148,
      }}
    >
      {/* Header */}
      <div
        className="px-3 py-1.5 text-xs font-bold tracking-widest uppercase"
        style={{ color: theme.accentColor }}
      >
        {theme.displayName}
      </div>

      {/* Divider */}
      <div className="h-px" style={{ background: `${theme.accentColor}30` }} />

      {/* Items */}
      <div className="p-2 space-y-1.5">
        {entries.map(([type, style]) => (
          <div key={type} className="flex items-center gap-2">
            {/* Colored dot */}
            <span
              className="w-5 h-5 rounded-full flex items-center justify-center text-xs flex-shrink-0"
              style={{ backgroundColor: style.color }}
            >
              {style.icon}
            </span>
            <span className="text-xs text-white/80 leading-tight truncate flex-1">
              {style.label}
            </span>
            {counts && counts[type] !== undefined && (
              <span
                className="text-[10px] font-bold ml-auto tabular-nums"
                style={{ color: style.color }}
              >
                {counts[type]}
              </span>
            )}
          </div>
        ))}

        {/* Route line sample */}
        <div className="flex items-center gap-2 mt-2 pt-1.5 border-t border-white/10">
          <div
            className="h-0.5 w-5 rounded-full flex-shrink-0"
            style={{ backgroundColor: theme.routeColor }}
          />
          <span className="text-xs text-white/60">Route</span>
        </div>
      </div>
    </div>
  );
}
