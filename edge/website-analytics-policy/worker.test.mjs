// @vitest-environment node
import { describe, expect, it } from "vitest";
import worker from "./worker.mjs";

const active = { WEBSITE_ANALYTICS_ENABLED: "1", WEBSITE_ANALYTICS_US_OPT_OUT: "1" };
const origin = "https://solomonsolutions.tech";

function policy(cf, headers = {}, env = active, host = origin) {
  const request = new Request(host + "/api/website-analytics-policy", { headers });
  if (cf !== undefined) Object.defineProperty(request, "cf", { value: cf });
  return worker.fetch(request, env);
}

describe("Cloudflare public website analytics policy", () => {
  it("uses trusted request metadata and explicit flags, and avoids caching", async () => {
    const response = policy({ country: "US" });
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({ enabled: true, blocked: false, defaultOn: true });
    expect(await policy({ country: "US" }, {}, { ...active, WEBSITE_ANALYTICS_US_OPT_OUT: "0" }).json())
      .toMatchObject({ enabled: true, defaultOn: false });
    expect(await policy({ country: "US" }, {}, {}).json())
      .toMatchObject({ enabled: false, defaultOn: false });
  });

  it("ignores supplied country headers and fails closed for missing/non-US metadata", async () => {
    const supplied = { "x-vercel-ip-country": "US", "cf-ipcountry": "US" };
    expect(await policy(undefined, supplied).json()).toMatchObject({ defaultOn: false });
    expect(await policy({ country: "CA" }, supplied).json()).toMatchObject({ defaultOn: false });
  });

  it.each(["sec-gpc", "dnt"])("honors %s even in the default-on region", async header => {
    expect(await policy({ country: "US" }, { [header]: "1" }).json())
      .toMatchObject({ blocked: true, defaultOn: false });
  });

  it("rejects deployment and other hostnames", () => {
    expect(policy({ country: "US" }, {}, active, "https://preview.workers.dev").status).toBe(404);
  });
});
