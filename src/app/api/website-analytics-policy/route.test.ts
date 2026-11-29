// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

vi.mock("@/lib/public-analytics-config", () => ({
  publicAnalyticsConfig: { enabled: true, hosts: ["solomonsolutions.tech", "www.solomonsolutions.tech"] },
}));

afterEach(() => vi.unstubAllEnvs());

function policy(headers: HeadersInit = {}, origin = "https://solomonsolutions.tech") {
  return GET(new Request(origin + "/api/website-analytics-policy", { headers }));
}

describe("origin fallback analytics policy", () => {
  function production() {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("WEBSITE_ANALYTICS_US_OPT_OUT", "1");
  }

  it("retains opt-in without guessing visitor geography, and does not cache", async () => {
    production();
    const result = policy({ "x-vercel-ip-country": "US", "cf-ipcountry": "US" });
    expect(result.headers.get("cache-control")).toBe("private, no-store");
    expect(await result.json()).toEqual({ enabled: true, blocked: false, defaultOn: false });
  });

  it("keeps the www alias opt-in only", async () => {
    production();
    expect(await policy({ "x-vercel-ip-country": "US" }, "https://www.solomonsolutions.tech").json())
      .toEqual({ enabled: true, blocked: false, defaultOn: false });
  });

  it("disables preview and noncanonical hosts", async () => {
    production();
    expect(await policy({}, "https://app.solomonsolutions.tech").json())
      .toMatchObject({ enabled: false, defaultOn: false });
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(await policy({ "x-vercel-ip-country": "US" }).json())
      .toMatchObject({ enabled: false, defaultOn: false });
  });
});
