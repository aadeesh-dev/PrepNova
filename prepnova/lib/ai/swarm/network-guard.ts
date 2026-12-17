/**
 * Network Guard — SSRF Blocklist
 *
 * Validates that a URL targets a safe external host before any `fetch()` call.
 * Blocks loopback, RFC 1918 private ranges, link-local (cloud metadata), and
 * non-HTTP/HTTPS schemes.
 *
 * Usage:
 *   assertSafeExternalUrl(url); // throws on blocked URLs
 *   const res = await fetch(url, ...);
 */

/** Hostname patterns that must never be fetched by agent tools. */
const BLOCKED_PATTERNS: RegExp[] = [
  // Loopback
  /^localhost$/i,
  /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,
  /^::1$/,

  // Link-local / cloud metadata (AWS, GCP, Azure, Docker)
  /^169\.254\.\d{1,3}\.\d{1,3}$/,
  /^fe80:/i,

  // RFC 1918 Class A — 10.0.0.0/8
  /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/,

  // RFC 1918 Class B — 172.16.0.0/12
  /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/,

  // RFC 1918 Class C — 192.168.0.0/16
  /^192\.168\.\d{1,3}\.\d{1,3}$/,

  // IPv6 Unique Local — fc00::/7
  /^fc[0-9a-f]{2}:/i,

  // Other internal/special-purpose ranges
  /^0\.0\.0\.0$/,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}$/, // Carrier-grade NAT
];

/**
 * Assert that a URL is safe to fetch from an agent tool context.
 *
 * @param urlString - The URL to validate (must be absolute)
 * @returns The same URL string if safe, for convenient chaining
 * @throws If the URL is non-HTTP/HTTPS or targets a blocked IP/hostname range
 */
export function assertSafeExternalUrl(urlString: string): string {
  let url: URL;

  try {
    url = new URL(urlString);
  } catch {
    throw new Error(`[network-guard] Invalid URL: ${urlString}`);
  }

  // Only HTTP and HTTPS are allowed — no file://, ftp://, data://, etc.
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(
      `[network-guard] Blocked protocol "${url.protocol}" — only HTTP/HTTPS allowed`
    );
  }

  const hostname = url.hostname.toLowerCase();

  for (const pattern of BLOCKED_PATTERNS) {
    if (pattern.test(hostname)) {
      throw new Error(
        `[network-guard] SSRF blocked: access to internal host "${hostname}" is forbidden`
      );
    }
  }

  return urlString;
}
