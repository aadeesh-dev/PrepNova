import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const redis =
  process.env.UPSTASH_REDIS_REST_URL &&
  process.env.UPSTASH_REDIS_REST_TOKEN &&
  process.env.LOAD_TESTING !== "true"
    ? new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
      })
    : null;

const apiLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(60, "60 s"),
      analytics: false,
      prefix: "ratelimit:api",
    })
  : null;

function addSecurityHeaders(response: NextResponse): NextResponse {
  const isDev = process.env.NODE_ENV === "development";

  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-XSS-Protection", "1; mode=block");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set(
    "Content-Security-Policy",
    "default-src 'self'; " +
      `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}; ` +
      "worker-src 'self' blob:; " +
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
      "font-src 'self' data: https://fonts.gstatic.com; " +
      "img-src 'self' data: https: blob:; " +
      "connect-src 'self' " +
        "http://localhost:11434 http://127.0.0.1:11434 " +
        "https://generativelanguage.googleapis.com " +
        "https://prod.spline.design https://*.spline.design https://www.gstatic.com " +
        "https://cdn.jsdelivr.net " +
        "https://basemaps.cartocdn.com https://*.cartocdn.com " +
        "https://server.arcgisonline.com " +
        "https://*.tile.openstreetmap.org " +
        "https://router.project-osrm.org " +
        "https://nominatim.openstreetmap.org; " +
      "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com; " +
      "frame-ancestors 'none';"
  );
  response.headers.set(
    "Permissions-Policy",
    "camera=(self), microphone=(self), geolocation=(self)"
  );
  return response;
}

function tooManyRequests(limit: number, reset: number, retryAfter: number): NextResponse {
  return new NextResponse(
    JSON.stringify({
      error: "Too Many Requests",
      message: "You have exceeded the rate limit. Please wait before retrying.",
      retryAfter,
    }),
    {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "X-RateLimit-Limit": String(limit),
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": String(Math.ceil(reset / 1000)),
        "Retry-After": String(retryAfter),
      },
    }
  );
}

export default auth(async (req) => {
  try {
    const { pathname } = req.nextUrl;

    if (pathname.startsWith("/api/") && apiLimiter) {
      const ip =
        req.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
        req.headers.get("x-real-ip") ??
        "anonymous";

      try {
        const { success, limit, remaining, reset } = await apiLimiter.limit(`ip:${ip}`);
        if (!success) {
          const retryAfter = Math.max(0, Math.ceil((reset - Date.now()) / 1000));
          return tooManyRequests(limit, reset, retryAfter);
        }
        req.headers.set("x-ratelimit-limit", String(limit));
        req.headers.set("x-ratelimit-remaining", String(remaining));
        req.headers.set("x-ratelimit-reset", String(Math.ceil(reset / 1000)));
      } catch {
        console.warn("[Proxy] Rate limiter Redis error — failing open");
      }
    }

    if (
      pathname.includes("/stream") ||
      pathname.includes("-stream") ||
      pathname === "/api/chat" ||
      pathname.startsWith("/api/chat")
    ) {
      return NextResponse.next();
    }

    const isLoggedIn = !!req.auth;
    const isDashboardRoute = pathname.startsWith("/dashboard");

    if (isDashboardRoute && !isLoggedIn) {
      return NextResponse.redirect(new URL("/login", req.url));
    }

    const response = NextResponse.next();
    return addSecurityHeaders(response);
  } catch (error) {
    console.error("[Proxy] Error processing request:", error);
    return NextResponse.next();
  }
});

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|\\.well-known/|.*\\.(?:png|jpg|jpeg|gif|webp|svg|ico)).*)",
  ],
};
