import type { ReactNode } from "react";

/**
 * Map route layout — injects maplibre-gl.css at the segment level.
 *
 * We cannot import the CSS inside the dynamic chunk (MapViewClient) because
 * Turbopack has a known issue with CSS imports in lazy-loaded JS modules.
 * Placing it in this layout file ensures it is bundled as a top-level CSS
 * link for all routes under /dashboard/map.
 */
import "maplibre-gl/dist/maplibre-gl.css";

export default function MapLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
