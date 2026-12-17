import { DrizzleAdapter } from "@auth/drizzle-adapter";
import type { Adapter } from "next-auth/adapters";
import { db } from "@/lib/db";
import { sessions } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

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

export function createCustomAdapter(
  ...args: Parameters<typeof DrizzleAdapter>
): Adapter {
  const baseAdapter = DrizzleAdapter(...args);

  return {
    ...baseAdapter,
    async createSession(session) {
      const createdSession = await baseAdapter.createSession!(session);

      setTimeout(async () => {
        try {
          const { headers } = await import("next/headers");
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
            .where(eq(sessions.sessionToken, createdSession.sessionToken));
        } catch {
          // non-fatal
        }
      }, 0);

      return createdSession;
    },
  };
}
