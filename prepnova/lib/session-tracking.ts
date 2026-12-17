import { auth } from "@/auth";
import { db } from "@/lib/db";
import { sessions } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { headers } from "next/headers";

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

export async function trackBrowserSession() {
  try {
    const session = await auth();
    if (!session?.user?.id) return;

    const headersList = await headers();
    const userAgent = headersList.get("user-agent") || "";
    const forwarded = headersList.get("x-forwarded-for");
    const ipAddress = forwarded ? forwarded.split(",")[0] : headersList.get("x-real-ip") || "unknown";

    const deviceInfo = parseUserAgent(userAgent);
    const sessionToken = `${session.user.id}-${deviceInfo.device}-${deviceInfo.browser}-${ipAddress}`.replace(/\s/g, "-");

    const existingSession = await db
      .select()
      .from(sessions)
      .where(eq(sessions.sessionToken, sessionToken))
      .limit(1);

    const now = new Date();
    const expiryDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

    if (existingSession.length > 0) {
      await db
        .update(sessions)
        .set({ lastActiveAt: now, expires: expiryDate })
        .where(eq(sessions.sessionToken, sessionToken));
    } else {
      await db.insert(sessions).values({
        sessionToken,
        userId: session.user.id,
        expires: expiryDate,
        device: deviceInfo.device,
        browser: deviceInfo.browser,
        os: deviceInfo.os,
        ipAddress,
        location: null,
        createdAt: now,
        lastActiveAt: now,
      });
    }
  } catch (error) {
    console.error("Failed to track browser session:", error);
  }
}
