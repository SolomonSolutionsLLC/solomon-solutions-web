import { publicAnalyticsConfig } from "@/lib/public-analytics-config";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const url = new URL(request.url);
  const enabled = publicAnalyticsConfig.enabled &&
    process.env.VERCEL === "1" &&
    process.env.VERCEL_ENV === "production" &&
    url.protocol === "https:" && !url.port && publicAnalyticsConfig.hosts.includes(url.hostname);
  const blocked = request.headers.get("sec-gpc") === "1" || request.headers.get("dnt") === "1";

  // The production ingress is proxied by Cloudflare. Vercel country headers
  // may describe that proxy, so this fallback never enables regional default.
  return Response.json({ enabled, blocked, defaultOn: false }, {
    headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" },
  });
}
