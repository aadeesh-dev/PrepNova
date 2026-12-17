import type { MapPoint } from "@/lib/map/types";

/**
 * Geocode a place name → {lat, lng} via Nominatim (free, no key).
 * Returns null if not found.
 */
export async function geocode(place: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(place)}&format=json&limit=1`;
    const res = await fetch(url, {
      headers: { "User-Agent": "HackBoiler/1.0 (hackathon project)" },
    });
    const data = await res.json();
    if (!data?.length) return null;
    return { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
  } catch {
    return null;
  }
}

/**
 * Geocode an array of place names. Skips any that can't be resolved.
 */
export async function geocodePlaces(places: string[]): Promise<MapPoint[]> {
  const results: MapPoint[] = [];
  for (const place of places) {
    const coords = await geocode(place);
    if (coords) {
      results.push({
        id: `geocoded-${crypto.randomUUID()}`,
        label: place,
        lat: coords.lat,
        lng: coords.lng,
        type: "poi",
        description: `Geocoded: ${place}`,
      });
    }
  }
  return results;
}
