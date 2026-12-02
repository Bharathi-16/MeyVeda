import { NextRequest } from "next/server";

/**
 * Client IP for rate limiting and audit logs.
 *
 * X-Forwarded-For is a list the client can pre-fill: "spoofed, real-client, proxy...".
 * Only the entries appended by our own proxies can be trusted, so we read from the
 * right. TRUSTED_PROXY_HOPS = how many proxies sit in front of the app (default 1:
 * the hosting load balancer). Reading the first (leftmost) entry let anyone bypass
 * the per-IP OTP limit by sending a new value each time.
 */
export function getRequestIp(req: NextRequest): string {
  const forwardedFor = req.headers.get("x-forwarded-for");

  if (forwardedFor) {
    const hops = forwardedFor
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    const trusted = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS) || 1);
    const ip = hops[Math.max(0, hops.length - trusted)];
    if (ip) return ip;
  }

  return (
    req.headers.get("x-real-ip") ||
    req.headers.get("cf-connecting-ip") ||
    "unknown"
  );
}

export function getRequestUserAgent(req: NextRequest): string {
  return req.headers.get("user-agent") || "unknown";
}
