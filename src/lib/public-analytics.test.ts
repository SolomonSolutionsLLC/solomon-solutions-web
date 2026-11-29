import { describe, expect, it } from "vitest";
import { CONSENT_LIFETIME_MS, canUseDefaultAnalytics, effectiveChoice, encodeConsent, readConsent } from "./public-analytics";

describe("website analytics preferences", () => {
  it("preserves a prior rejection past the lifetime of an opt-in", () => {
    const now = CONSENT_LIFETIME_MS + 1;
    expect(readConsent(encodeConsent("rejected", 0), now)).toBe("rejected");
    expect(readConsent(encodeConsent("accepted", 0), now)).toBeNull();
  });

  it("honors privacy signals and a saved rejection independently of the region", () => {
    const us = { enabled: true, blocked: false, defaultOn: true };
    expect(effectiveChoice(us, null, false, true)).toBe("accepted");
    expect(effectiveChoice(us, "rejected", false, true)).toBe("rejected");
    expect(effectiveChoice(us, null, false, false)).toBeNull();
    expect(effectiveChoice(us, "accepted", true, true)).toBe("rejected");
    expect(effectiveChoice({ ...us, blocked: true }, "accepted", false, true)).toBe("rejected");
    expect(effectiveChoice(null, "accepted", false, true)).toBe("rejected");
    expect(effectiveChoice({ ...us, defaultOn: false }, null, false, true)).toBeNull();
  });

  it("only defaults on when an opt-out can be stored and no prior choice exists", () => {
    window.localStorage.clear();
    expect(canUseDefaultAnalytics(window.localStorage, "test")).toBe(true);
    window.localStorage.setItem("test", encodeConsent("rejected"));
    expect(canUseDefaultAnalytics(window.localStorage, "test")).toBe(false);
    window.localStorage.clear();
    const denied = { getItem() { throw Error("storage denied"); } } as unknown as Storage;
    expect(canUseDefaultAnalytics(denied, "test")).toBe(false);
  });
});
