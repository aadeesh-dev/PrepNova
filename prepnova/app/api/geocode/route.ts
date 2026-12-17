import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { serverActionLimiter, checkDistributedRateLimit } from "@/lib/rate-limit";

interface NominatimResult {
  place_id: string;
  display_name: string;
  lat: string;
  lon: string;
  type: string;
  importance: number;
  address?: Record<string, string>;
}

export async function GET(req: NextRequest) {
  // Issue 11: Auth guard + rate limiting.
  // The geocode proxy hits Nominatim's servers — unauthenticated callers could
  // exhaust our IP's rate limit with Nominatim (leading to IP bans) or use
  // the endpoint as a free geocoding proxy.
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json([], { status: 401 });
  }

  const { success } = await checkDistributedRateLimit(session.user.id, serverActionLimiter);
  if (!success) {
    return NextResponse.json([], { status: 429 });
  }

  const q = req.nextUrl.searchParams.get("q")?.trim();
  const limit = Math.min(parseInt(req.nextUrl.searchParams.get("limit") ?? "5"), 10);

  if (!q || q.length < 2) return NextResponse.json([]);

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=${limit}&addressdetails=1&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "HackBoiler/1.0 (open-source hackathon boilerplate)",
        "Accept-Language": "en",
      },
      next: { revalidate: 30 }, // cache results for 30s per query
    });

    if (!res.ok) return NextResponse.json([]);

    const data: NominatimResult[] = await res.json();

    // Return a clean, minimal payload to the client
    const results = data.map((r) => ({
      id: r.place_id,
      name: r.display_name.split(",")[0].trim(),
      fullName: r.display_name,
      lat: parseFloat(r.lat),
      lng: parseFloat(r.lon),
      type: r.type,
    }));

    return NextResponse.json(results);
  } catch {
    return NextResponse.json([]);
  }
}
