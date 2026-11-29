// Attach only to solomonsolutions.tech/api/website-analytics-policy.
const SITE_HOST = "solomonsolutions.tech";

const worker = {
  fetch(request, env) {
    const url = new URL(request.url);
    const canonical = url.protocol === "https:" && !url.port && url.hostname === SITE_HOST &&
      url.pathname === "/api/website-analytics-policy";
    const enabled = canonical && env.WEBSITE_ANALYTICS_ENABLED === "1";
    const blocked = request.headers.get("sec-gpc") === "1" ||
      request.headers.get("dnt") === "1";

    if (!canonical || request.method !== "GET") {
      return new Response(null, { status: canonical ? 405 : 404,
        headers: { "Cache-Control": "private, no-store" } });
    }

    // Request.cf.country is Cloudflare runtime metadata, never a client header.
    // If the field is unavailable, no regional default applies.
    return Response.json({
      enabled, blocked, defaultOn: enabled && !blocked &&
        env.WEBSITE_ANALYTICS_US_OPT_OUT === "1" && request.cf?.country === "US",
    }, { headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
  },
};

export default worker;
