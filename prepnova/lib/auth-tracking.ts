import { db } from "@/lib/db";
import { loginHistory, sessions } from "@/lib/db/schema";
import { headers } from "next/headers";
import { eq } from "drizzle-orm";

interface LoginTrackingData {
  userId: string;
  authMethod: "password" | "passkey" | "google" | "github" | "facebook";
  success: boolean;
  failureReason?: string;
}

async function getLocationFromIP(ip: string): Promise<string | null> {
  if (
    ip === "unknown" ||
    ip === "127.0.0.1" ||
    ip === "::1" ||
    ip.startsWith("192.168.") ||
    ip.startsWith("10.") ||
    ip.startsWith("172.")
  ) {
    return "Localhost (Development)";
  }

  try {
    const response = await fetch(`http://ip-api.com/json/${ip}?fields=city,country`, {
      signal: AbortSignal.timeout(2000),
    });
    if (response.ok) {
      const data = await response.json();
      if (data.city && data.country) {
        return `${data.city}, ${data.country}`;
      }
    }
  } catch {
    // non-fatal
  }
  return null;
}

function parseUserAgent(userAgent: string): {
  device: string;
  browser: string;
  os: string;
} {
  let device = "Desktop";
  let browser = "Unknown Browser";
  let os = "Unknown OS";

  if (userAgent.includes("Windows")) os = "Windows";
  else if (userAgent.includes("Mac OS X")) os = "macOS";
  else if (userAgent.includes("Linux")) os = "Linux";
  else if (userAgent.includes("Android")) os = "Android";
  else if (userAgent.includes("iOS") || userAgent.includes("iPhone") || userAgent.includes("iPad")) os = "iOS";

  if (userAgent.includes("Chrome") && !userAgent.includes("Edg")) browser = "Chrome";
  else if (userAgent.includes("Safari") && !userAgent.includes("Chrome")) browser = "Safari";
  else if (userAgent.includes("Firefox")) browser = "Firefox";
  else if (userAgent.includes("Edg")) browser = "Edge";
  else if (userAgent.includes("Opera") || userAgent.includes("OPR")) browser = "Opera";

  if (userAgent.includes("Mobile")) device = "Mobile Device";
  else if (userAgent.includes("Tablet") || userAgent.includes("iPad")) device = "Tablet";

  if (userAgent.includes("iPhone")) device = "iPhone";
  else if (userAgent.includes("iPad")) device = "iPad";
  else if (userAgent.includes("Macintosh")) device = "Mac";

  return { device, browser, os };
}

export async function trackLogin(data: LoginTrackingData) {
  try {
    let userAgent = "";
    let ipAddress = "unknown";

    try {
      const headersList = await headers();
      userAgent = headersList.get("user-agent") || "";
      const forwarded = headersList.get("x-forwarded-for");
      ipAddress = forwarded ? forwarded.split(",")[0] : headersList.get("x-real-ip") || "unknown";
    } catch {
      // ignore outside request context
    }

    const deviceInfo = parseUserAgent(userAgent);
    const location = await getLocationFromIP(ipAddress);

    await db.insert(loginHistory).values({
      id: crypto.randomUUID(),
      userId: data.userId,
      loginTime: new Date(),
      device: deviceInfo.device,
      browser: deviceInfo.browser,
      os: deviceInfo.os,
      ipAddress,
      location,
      authMethod: data.authMethod,
      success: data.success,
      failureReason: data.failureReason || null,
    });
  } catch (error) {
    console.error("Failed to track login:", error);
  }
}

export async function updateSessionMetadata(sessionToken: string) {
  try {
    const headersList = await headers();
    const userAgent = headersList.get("user-agent") || "";
    const forwarded = headersList.get("x-forwarded-for");
    const ipAddress = forwarded ? forwarded.split(",")[0] : headersList.get("x-real-ip") || "unknown";
    const deviceInfo = parseUserAgent(userAgent);

    await db
      .update(sessions)
      .set({
        device: deviceInfo.device,
        browser: deviceInfo.browser,
        os: deviceInfo.os,
        ipAddress,
        location: null,
        lastActiveAt: new Date(),
      })
      .where(eq(sessions.sessionToken, sessionToken));
  } catch (error) {
    console.error("Failed to update session metadata:", error);
  }
}
