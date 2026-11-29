import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PublicAnalytics } from "./PublicAnalytics";
import type { PublicAnalyticsConfig } from "@/lib/public-analytics";

vi.mock("next/navigation", () => ({ usePathname: () => window.location.pathname }));

const config: PublicAnalyticsConfig = {
  enabled: true, measurementId: "G-TESTSTREAM", hosts: ["solomonsolutions.tech"],
  canonicalOrigin: "https://solomonsolutions.tech", storageKey: "solomon-test-analytics",
  privacyHref: "/privacy#website-analytics-settings", pages: { "/": "Home", "/privacy": "Privacy" },
};
const analyticsWindow = window as Window & { dataLayer?: IArguments[] };
const script = () => document.querySelector("#public-site-google-analytics");
const policy = (defaultOn: boolean, blocked = false) =>
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ enabled: true, defaultOn, blocked }) })));
const visit = (path: string) =>
  (globalThis as typeof globalThis & { jsdom: { reconfigure: (value: { url: string }) => void } })
    .jsdom.reconfigure({ url: config.canonicalOrigin + path });

beforeEach(() => { visit("/"); localStorage.clear(); });
afterEach(() => {
  cleanup();
  script()?.remove();
  delete analyticsWindow.dataLayer;
  vi.unstubAllGlobals();
});

describe("public website analytics controls", () => {
  it("sends a sanitized URL in the default-on region and persists the privacy-page opt-out", async () => {
    visit("/privacy?screen_input=not-for-analytics#website-analytics-settings");
    policy(true);
    const view = render(<PublicAnalytics config={config} />);
    expect(await screen.findByText("Analytics is on in this browser.")).toBeTruthy();
    await waitFor(() => expect(script()).toBeTruthy());
    const hit = analyticsWindow.dataLayer?.map(event => Array.from(event)).find(event => event[1] === "page_view");
    expect(hit?.[2]).toMatchObject({ page_location: config.canonicalOrigin + "/privacy", page_referrer: "" });
    expect(JSON.stringify(hit)).not.toContain("screen_input");
    fireEvent.click(screen.getByRole("button", { name: "Turn analytics off" }));
    expect(await screen.findByText("Analytics is off in this browser.")).toBeTruthy();
    expect(script()).toBeNull();
    view.unmount();
    render(<PublicAnalytics config={config} />);
    expect(await screen.findByText("Analytics is off in this browser.")).toBeTruthy();
    expect(script()).toBeNull();
  });

  it("does not load Google outside the default region before a choice", async () => {
    policy(false);
    render(<PublicAnalytics config={config} />);
    expect(await screen.findByRole("heading", { name: "Optional website analytics" })).toBeTruthy();
    expect(script()).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Turn analytics on" }));
    await waitFor(() => expect(script()).toBeTruthy());
  });

  it("respects GPC supplied by ingress even for a saved acceptance", async () => {
    visit("/privacy");
    localStorage.setItem(config.storageKey, JSON.stringify({ version: 1, choice: "accepted", savedAt: Date.now() }));
    policy(false, true);
    render(<PublicAnalytics config={config} />);
    expect(await screen.findByText("Analytics is off in this browser.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Turn analytics on" })).toBeNull();
    expect(script()).toBeNull();
  });
});
