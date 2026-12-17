"use client";

import dynamic from "next/dynamic";
import type { MapViewProps } from "@/lib/map/types";

/**
 * Map skeleton shown while MapLibre GL loads
 */
function MapSkeleton({ height }: { height?: string }) {
  return (
    <div
      className="w-full rounded-xl overflow-hidden bg-gray-100 dark:bg-gray-800 animate-pulse flex items-center justify-center"
      style={{ height: height ?? "500px" }}
    >
      <div className="text-center space-y-2">
        <div className="text-3xl">🗺️</div>
        <p className="text-sm text-gray-400 dark:text-gray-500">Loading map…</p>
      </div>
    </div>
  );
}

const MapViewClient = dynamic(
  () => import("./MapViewClient").then((m) => m.MapViewClient),
  {
    ssr: false,
    loading: () => <MapSkeleton />,
  }
);

/**
 * MapView — the primary public API.
 *
 * @example
 * import { MapView } from "@/components/map"
 * import { themes } from "@/lib/map/themes"
 *
 * <MapView
 *   theme={themes.disasterRelief}
 *   points={[...]}
 *   routes={[{ from: shelter, to: hospital }]}
 *   height="600px"
 *   showLegend
 * />
 */
export function MapView(props: MapViewProps) {
  return <MapViewClient {...props} />;
}
