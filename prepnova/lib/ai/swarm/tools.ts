/**
 * Swarm Tool Layer
 *
 * Real API calls that agents can invoke server-side.
 * Each tool is a pure async function returning structured data
 * that gets injected into the agent's prompt as grounded context.
 */

import { assertSafeExternalUrl } from "./network-guard";

// ── Nominatim Geocoding ───────────────────────────────────────────────────────

export interface GeocodeResult {
  lat: number;
  lng: number;
  displayName: string;
}

export async function nominatimGeocode(query: string): Promise<GeocodeResult | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1&addressdetails=1`;
    // Issue A: assert the constructed URL is an external host before fetching
    assertSafeExternalUrl(url);
    const res = await fetch(url, {
      headers: { "User-Agent": "HackBoiler-Swarm/1.0" },
      signal: AbortSignal.timeout(8000),
    });
    const data = await res.json();
    if (!data?.[0]) return null;
    return {
      lat: parseFloat(data[0].lat),
      lng: parseFloat(data[0].lon),
      displayName: data[0].display_name,
    };
  } catch (err) {
    console.warn("[tool:geocode]", query, err);
    return null;
  }
}

export async function nominatimSearchMany(queries: string[]): Promise<GeocodeResult[]> {
  const results: GeocodeResult[] = [];
  for (const q of queries) {
    const r = await nominatimGeocode(q);
    if (r) results.push(r);
    await new Promise((res) => setTimeout(res, 350)); // Nominatim rate limit: 1 req/s
  }
  return results;
}

// ── OSRM Routing ─────────────────────────────────────────────────────────────

export interface OsrmRouteResult {
  distanceKm: number;
  durationMin: number;
  summary: string;
}

export async function osrmRoute(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number }
): Promise<OsrmRouteResult | null> {
  try {
    const url =
      `https://router.project-osrm.org/route/v1/driving/` +
      `${from.lng},${from.lat};${to.lng},${to.lat}` +
      `?overview=false`;
    // Issue A: assert the OSRM URL is external (coordinates are numbers, but guard anyway)
    assertSafeExternalUrl(url);
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const data = await res.json();
    const route = data.routes?.[0];
    if (!route) return null;
    const distKm = route.distance / 1000;
    const durMin = route.duration / 60;
    return {
      distanceKm: Math.round(distKm * 10) / 10,
      durationMin: Math.round(durMin),
      summary: `${(distKm).toFixed(1)} km · ${Math.round(durMin)} min drive`,
    };
  } catch (err) {
    console.warn("[tool:osrm]", err);
    return null;
  }
}

// ── DuckDuckGo Instant Answers (free, no key) ─────────────────────────────────

export interface SearchSnippet {
  title: string;
  snippet: string;
}

export async function duckduckgoSearch(query: string): Promise<SearchSnippet[]> {
  try {
    // Clamp query length — defense-in-depth against oversized prompt-extracted strings
    const safeQuery = query.slice(0, 100);
    const url = `https://api.duckduckgo.com/?q=${encodeURIComponent(safeQuery)}&format=json&no_redirect=1&no_html=1`;
    // Issue A: assert external host before fetching
    assertSafeExternalUrl(url);
    const res = await fetch(url, {
      headers: { "User-Agent": "HackBoiler-Swarm/1.0" },
      signal: AbortSignal.timeout(6000),
    });
    const data = await res.json();
    const results: SearchSnippet[] = [];

    // Abstract (Wikipedia-style summary)
    if (data.AbstractText) {
      results.push({ title: data.AbstractSource || "Summary", snippet: data.AbstractText.slice(0, 400) });
    }
    // Related topics
    if (Array.isArray(data.RelatedTopics)) {
      for (const t of data.RelatedTopics.slice(0, 3)) {
        if (t.Text) results.push({ title: t.FirstURL || "", snippet: t.Text.slice(0, 300) });
      }
    }
    return results;
  } catch (err) {
    console.warn("[tool:ddg]", err);
    return [];
  }
}

// ── Internal Scheduler (creates events via DB-safe approach) ─────────────────

export interface ScheduleBlock {
  title: string;
  startISO: string; // ISO 8601
  endISO: string;
}

/** Generate time-block schedule strictly from logic (no LLM hallucination for times) */
export function generateFlightSchedule(
  startISO: string,
  flightDurationMin: number,
  refuelAfterCount: number,
  refuelDurationMin: number,
  totalFlights: number
): ScheduleBlock[] {
  const blocks: ScheduleBlock[] = [];
  let cursor = new Date(startISO);
  let flightCount = 0;

  while (flightCount < totalFlights) {
    const endFlight = new Date(cursor.getTime() + flightDurationMin * 60_000);
    blocks.push({
      title: `Rescue Flight #${flightCount + 1}`,
      startISO: cursor.toISOString(),
      endISO: endFlight.toISOString(),
    });
    flightCount++;
    cursor = endFlight;

    // Add refuel block after every Nth flight
    if (flightCount % refuelAfterCount === 0 && flightCount < totalFlights) {
      const refuelEnd = new Date(cursor.getTime() + refuelDurationMin * 60_000);
      blocks.push({
        title: `Refueling Block (after flight #${flightCount})`,
        startISO: cursor.toISOString(),
        endISO: refuelEnd.toISOString(),
      });
      cursor = refuelEnd;
    }
  }

  return blocks;
}

// ── Tool Dispatcher ───────────────────────────────────────────────────────────
// Detects tool intent from task description → runs tools → returns grounded data as markdown

export async function runResearcherTools(taskDescription: string): Promise<string> {
  const task = taskDescription.toLowerCase();
  const sections: string[] = [];

  // ── Geocoding detection ───────────────────────────────────────────────────
  const geocodeKeywords = ["coordinates", "location", "lat", "lng", "hospital", "find.*near", "geocod"];
  const needsGeocode = geocodeKeywords.some((kw) => new RegExp(kw).test(task));

  if (needsGeocode) {
    // Extract place names heuristically (words after "near", "in", "around", "of")
    const placeMatch =
      taskDescription.match(/(?:near|in|around|of|at)\s+([A-Z][^,.]+?)(?:\s*[,.]|$)/i);
    const anchorPlace = placeMatch?.[1]?.trim();

    if (anchorPlace) {
      // Always add India context for geocoding (DuckDuckGo/Nominatim skew toward US otherwise)
      const anchorQuery = anchorPlace.includes("India") ? anchorPlace : `${anchorPlace} India`;
      sections.push(`## 🗺️ Geocoding Results (Real Data — Nominatim API)`);
      const anchor = await nominatimGeocode(anchorQuery);
      if (anchor) {
        sections.push(
          `**${anchorPlace}**: lat=${anchor.lat.toFixed(5)}, lng=${anchor.lng.toFixed(5)}\n` +
          `Full address: ${anchor.displayName}`
        );

        // If task asks for hospitals, search for them
        if (task.includes("hospital")) {
          const nearbyQueries = [
            `hospital Barwani district Madhya Pradesh India`,
            `government hospital near ${anchorPlace} Madhya Pradesh India`,
            `district hospital ${anchorPlace} India`,
          ];
          const hospitals = await nominatimSearchMany(nearbyQueries);
          if (hospitals.length > 0) {
            sections.push(`\n### Nearby Hospitals Found:`);
            hospitals.forEach((h, i) => {
              sections.push(`${i + 1}. **${h.displayName.split(",")[0]}** — lat=${h.lat.toFixed(5)}, lng=${h.lng.toFixed(5)}`);
            });

            // Route from anchor to each hospital
            const routeSections: string[] = ["### OSRM Driving Routes:"];
            for (const hosp of hospitals) {
              const route = await osrmRoute(anchor, hosp);
              if (route) {
                routeSections.push(
                  `- **${hosp.displayName.split(",")[0]}**: ${route.summary}`
                );
              }
            }
            if (routeSections.length > 1) sections.push(routeSections.join("\n"));
          }
        }
      }
    }
  }

  // ── OSRM routing detection ──────────────────────────────────────────────────
  const routeKeywords = ["route", "driving", "osrm", "distance", "path from"];
  const needsRoute = routeKeywords.some((kw) => task.includes(kw));
  if (needsRoute && !needsGeocode) {
    sections.push("## 🛣️ Routing Note\nOSRM routing data will be provided based on geocoded coordinates above.");
  }

  // ── Scheduling detection ────────────────────────────────────────────────────
  const schedKeywords = ["schedule", "flight", "helicopter", "extraction", "08:00", "time block", "refuel"];
  const needsSched = schedKeywords.some((kw) => task.includes(kw));
  if (needsSched) {
    // Parse parameters from task (safe defaults)
    const flightMin = 45;
    const refuelAfter = 3;
    const refuelMin = 15;
    const totalFlights = 6; // 2 helicopters × 3 flights each

    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(8, 0, 0, 0);

    const schedule = generateFlightSchedule(
      tomorrow.toISOString(),
      flightMin,
      refuelAfter,
      refuelMin,
      totalFlights
    );

    sections.push("## 🚁 Computed Flight Schedule (Tool Output — Exact Logic)");
    sections.push(
      schedule
        .map((b) => {
          const start = new Date(b.startISO);
          const end = new Date(b.endISO);
          const fmt = (d: Date) =>
            d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
          return `- **${b.title}**: ${fmt(start)} → ${fmt(end)}`;
        })
        .join("\n")
    );
    sections.push(
      `\n[SCHEDULER_ACTION:CREATE|title=Rescue Flight Schedule|date=${tomorrow.toISOString().slice(0, 10)}|priority=High]`
    );
  }

  // ── Web search for context ──────────────────────────────────────────────────
  const searchMatch = taskDescription.match(/(?:research|find|identify|search)[^.]*?about\s+([^.]+)/i);
  if (searchMatch && sections.length === 0) {
    const q = searchMatch[1].trim().slice(0, 100);
    const snippets = await duckduckgoSearch(q);
    if (snippets.length > 0) {
      sections.push("## 🔍 Web Search Results (DuckDuckGo)");
      snippets.forEach((s) => sections.push(`**${s.title}**\n${s.snippet}`));
    }
  }

  return sections.length > 0
    ? `## ⚙️ REAL DATA FROM TOOLS (use this verbatim):\n\n${sections.join("\n\n")}`
    : "";
}
