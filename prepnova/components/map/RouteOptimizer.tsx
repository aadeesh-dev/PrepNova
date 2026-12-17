"use client";

import dynamic from "next/dynamic";
import type { MapPoint, MapTheme } from "@/lib/map/types";

const RouteOptimizerClient = dynamic(
  () => import("./RouteOptimizerClient").then((m) => m.RouteOptimizerClient),
  { ssr: false, loading: () => null }
);

interface Props {
  points: MapPoint[];
  theme: MapTheme;
  osrmBaseUrl?: string;
  onClose: () => void;
  center?: [number, number];
  height?: string;
  /** Pre-populate waypoints and auto-optimize on mount (used for saved trips) */
  initialWaypoints?: MapPoint[];
}

export function RouteOptimizer(props: Props) {
  return <RouteOptimizerClient {...props} />;
}
