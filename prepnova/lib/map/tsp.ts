import type { MapPoint } from "./types";

export function haversineKm(a: MapPoint, b: MapPoint): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const chord =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(chord), Math.sqrt(1 - chord));
}

/** Nearest-neighbour TSP O(n²) — good for <50 stops */
export function nearestNeighborTSP(waypoints: MapPoint[]): MapPoint[] {
  if (waypoints.length <= 2) return [...waypoints];
  const unvisited = [...waypoints.slice(1)];
  const route: MapPoint[] = [waypoints[0]];
  while (unvisited.length > 0) {
    const last = route[route.length - 1];
    let ni = 0, nd = Infinity;
    for (let i = 0; i < unvisited.length; i++) {
      const d = haversineKm(last, unvisited[i]);
      if (d < nd) { nd = d; ni = i; }
    }
    route.push(unvisited.splice(ni, 1)[0]);
  }
  return route;
}

export function totalRouteKm(ordered: MapPoint[]): number {
  let km = 0;
  for (let i = 0; i < ordered.length - 1; i++) km += haversineKm(ordered[i], ordered[i + 1]);
  return km;
}
