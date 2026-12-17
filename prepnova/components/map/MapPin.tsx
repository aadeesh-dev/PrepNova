"use client";

import { useState } from "react";
import { Marker, Popup } from "react-map-gl/maplibre";
import type { MapPoint, MapTheme } from "@/lib/map/types";

interface MapPinProps {
  point: MapPoint;
  theme: MapTheme;
  onClick: (point: MapPoint) => void;
  /** Called when the popup is dismissed — use to clear parent selected state */
  onDeselect?: () => void;
  /** If set, renders a numbered badge (optimizer mode) */
  waypointNumber?: number;
}

function PinSVG({ color, size }: { color: string; size: number }) {
  return (
    <svg
      width={size}
      height={Math.round(size * 1.3)}
      viewBox="0 0 36 44"
      fill="none"
      style={{ filter: "drop-shadow(0 2px 4px rgba(0,0,0,0.35))" }}
    >
      <path d="M18 0C8.059 0 0 8.059 0 18c0 9.941 18 26 18 26S36 27.941 36 18C36 8.059 27.941 0 18 0z" fill={color} />
      <circle cx="18" cy="18" r="9" fill="white" fillOpacity="0.25" />
    </svg>
  );
}

export function MapPin({ point, theme, onClick, onDeselect, waypointNumber }: MapPinProps) {
  const [showPopup, setShowPopup] = useState(false);

  const style = theme.markerTypes[point.type] ?? {
    color: theme.accentColor,
    icon: "📍",
    label: point.type,
    size: 36,
  };
  const size = style.size ?? 36;

  const handleClose = () => {
    setShowPopup(false);
    onDeselect?.();
  };

  return (
    <>
      <Marker
        longitude={point.lng}
        latitude={point.lat}
        anchor="bottom"
        onClick={(e) => {
          e.originalEvent.stopPropagation();
          setShowPopup(true);
          onClick(point);
        }}
      >
        <div className="relative cursor-pointer transition-transform duration-150 hover:scale-110 active:scale-95" title={point.label}>
          <PinSVG color={style.color} size={size} />
          <span
            className="absolute left-1/2 select-none pointer-events-none"
            style={{ top: "38%", transform: "translate(-50%, -50%)", fontSize: Math.round(size * 0.42), lineHeight: 1 }}
          >
            {style.icon}
          </span>
          {waypointNumber !== undefined && (
            <div
              className="absolute -top-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white border-2 border-white"
              style={{ backgroundColor: theme.accentColor }}
            >
              {waypointNumber}
            </div>
          )}
        </div>
      </Marker>

      {showPopup && (
        <Popup
          longitude={point.lng}
          latitude={point.lat}
          anchor="bottom"
          offset={[0, -Math.round(size * 1.35)]}
          onClose={handleClose}
          closeButton={false}
          closeOnClick={true}
          maxWidth="280px"
        >
          <div className="p-1 min-w-[180px]">
            {/* Header row with type badge + custom close */}
            <div className="flex items-center justify-between gap-2 mb-2">
              <span
                className="text-xs px-2 py-0.5 rounded-full font-medium text-white"
                style={{ backgroundColor: style.color }}
              >
                {style.icon} {style.label}
              </span>
              <button
                onClick={(e) => { e.stopPropagation(); handleClose(); }}
                className="text-gray-400 hover:text-gray-700 text-lg leading-none font-light ml-auto"
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <p className="font-semibold text-sm text-gray-900 leading-snug">{point.label}</p>
            {point.description && (
              <p className="text-xs text-gray-500 mt-1 leading-relaxed">{point.description}</p>
            )}

            {point.metadata && Object.keys(point.metadata).length > 0 && (
              <div className="mt-2 pt-2 border-t border-gray-100 grid grid-cols-2 gap-x-2 gap-y-1">
                {Object.entries(point.metadata).map(([k, v]) => (
                  <div key={k}>
                    <span className="text-[10px] uppercase tracking-wide text-gray-400">{k}</span>
                    <p className="text-xs font-medium text-gray-700 truncate">{String(v)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Popup>
      )}
    </>
  );
}
