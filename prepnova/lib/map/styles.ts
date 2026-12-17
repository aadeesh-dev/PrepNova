import type { StyleSpecification } from "maplibre-gl";

/**
 * Keyless CARTO GL vector style JSON endpoints (MapLibre-compatible, no API key required).
 * Replaces legacy CARTO raster tile endpoints that display an "API KEY REQUIRED" watermark.
 */
export const CARTO_GL_STYLES = {
  light: "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json",
  dark: "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json",
} as const;

/** Esri World Imagery raster style for satellite view */
export const SATELLITE_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    esri: {
      type: "raster",
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: "© Esri, Maxar, Earthstar Geographics",
    },
  },
  layers: [{ id: "esri-sat", type: "raster", source: "esri" }],
};

export type BasemapStyleMode = "light" | "dark" | "satellite";

/** Return the MapLibre style URL or StyleSpecification for the requested basemap mode. */
export function getBasemapStyle(mode: BasemapStyleMode): string | StyleSpecification {
  if (mode === "satellite") return SATELLITE_STYLE;
  return mode === "dark" ? CARTO_GL_STYLES.dark : CARTO_GL_STYLES.light;
}
