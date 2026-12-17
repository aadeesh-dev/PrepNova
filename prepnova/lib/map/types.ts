/**
 * Map System — Core Types
 *
 * All interfaces are designed to be data-only. The MapView component
 * consumes them and renders accordingly, making it trivial to swap
 * data for any hackathon problem statement.
 */

// ── Marker ────────────────────────────────────────────────────────────────────

export interface MapPoint {
  id: string;
  lat: number;
  lng: number;
  label: string;
  description?: string;
  /** Key into theme.markerTypes — drives icon + color */
  type: string;
  metadata?: Record<string, string | number | boolean>;
}

// ── Route ─────────────────────────────────────────────────────────────────────

export interface MapRouteDefinition {
  from: MapPoint;
  to: MapPoint;
  /** Override theme.routeColor for this specific segment */
  color?: string;
  label?: string;
}

/** GeoJSON LineString geometry returned by OSRM */
export interface OsrmGeometry {
  type: "LineString";
  coordinates: [number, number][];
}

export interface OsrmRouteResult {
  geojson: OsrmGeometry | null;
  /** Meters */
  distance: number | null;
  /** Seconds */
  duration: number | null;
  loading: boolean;
  error: string | null;
}

// ── Theme ─────────────────────────────────────────────────────────────────────

export interface MapMarkerStyle {
  /** Hex fill color for the pin drop */
  color: string;
  /** Emoji or unicode symbol rendered inside the pin */
  icon: string;
  /** Human-readable label for the map legend */
  label: string;
  /** Pin size in px (default 36) */
  size?: number;
}

export interface MapTheme {
  id: string;
  displayName: string;
  /** Used for UI chrome: legend header, control buttons */
  accentColor: string;
  /** Color of drawn route lines */
  routeColor: string;
  routeWidth?: number;
  /** Map from point.type → visual style */
  markerTypes: Record<string, MapMarkerStyle>;
  /** Used in demo tagline */
  tagline?: string;
}

// ── Component Props ───────────────────────────────────────────────────────────

export interface MapViewProps {
  points: MapPoint[];
  theme: MapTheme;
  /**
   * Explicit route pairs. Hub-and-spoke, multi-drop, any topology.
   * Routes are fetched from OSRM and drawn as actual road paths.
   */
  routes?: MapRouteDefinition[];
  /** [lng, lat] — auto-fits all points if omitted */
  center?: [number, number];
  zoom?: number;
  /** CSS height string, default "500px" */
  height?: string;
  showLegend?: boolean;
  /** Off by default — flip on for 50+ point datasets */
  enableClustering?: boolean;
  onPointClick?: (point: MapPoint) => void;
  /** Called when the popup is closed or map background clicked — clear parent selected state */
  onDeselect?: () => void;
  /** Called with [lng,lat] when user clicks empty map area */
  onMapClick?: (lngLat: [number, number]) => void;
  className?: string;
  /** OSRM server base URL — swap for self-hosted instance in production */
  osrmBaseUrl?: string;
}
