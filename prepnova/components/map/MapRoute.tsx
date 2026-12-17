"use client";

import { Source, Layer } from "react-map-gl/maplibre";
import { useOsrmRoute } from "@/lib/map/osrm";
import type { MapRouteDefinition, MapTheme } from "@/lib/map/types";
import type { Feature } from "geojson";

interface MapRouteProps {
  route: MapRouteDefinition;
  theme: MapTheme;
  index: number;
  osrmBaseUrl?: string;
}

/**
 * Renders a single route segment as a GeoJSON line layer.
 * Fetches from OSRM for real road-following paths.
 * Falls back to a straight line if OSRM is unavailable.
 */
export function MapRoute({
  route,
  theme,
  index,
  osrmBaseUrl,
}: MapRouteProps) {
  const from: [number, number] = [route.from.lng, route.from.lat];
  const to: [number, number] = [route.to.lng, route.to.lat];

  const { geojson, loading } = useOsrmRoute(from, to, osrmBaseUrl);

  const color = route.color ?? theme.routeColor;
  const width = theme.routeWidth ?? 4;
  const sourceId = `route-${index}`;

  if (!geojson) return null;

  const geoJsonData: Feature = {
    type: "Feature",
    properties: { label: route.label ?? "" },
    geometry: geojson,
  };

  return (
    <Source id={sourceId} type="geojson" data={geoJsonData}>
      {/* Glow / casing layer */}
      <Layer
        id={`${sourceId}-casing`}
        type="line"
        layout={{ "line-join": "round", "line-cap": "round" }}
        paint={{
          "line-color": color,
          "line-width": width + 4,
          "line-opacity": 0.2,
        }}
      />
      {/* Main route line */}
      <Layer
        id={`${sourceId}-line`}
        type="line"
        layout={{ "line-join": "round", "line-cap": "round" }}
        paint={{
          "line-color": color,
          "line-width": width,
          "line-opacity": loading ? 0.5 : 0.85,
          ...(loading
            ? { "line-dasharray": [2, 2] }
            : {}),
        }}
      />
    </Source>
  );
}
