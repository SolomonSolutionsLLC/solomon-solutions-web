"use client";

import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { CONSENT_LIFETIME_MS, canUseDefaultAnalytics, createPublicAnalytics, effectiveChoice, encodeConsent, hasPrivacySignal, publicPage, readConsent, type AnalyticsChoice, type AnalyticsPolicy, type PublicAnalyticsConfig } from "@/lib/public-analytics";
import styles from "./PublicAnalytics.module.css";

const CHANGE_EVENT = "public-analytics-consent-change";
const subscribe = (notify: () => void) => {
  window.addEventListener("storage", notify);
  window.addEventListener(CHANGE_EVENT, notify);
  window.addEventListener("focus", notify);
  window.addEventListener("pageshow", notify);
  document.addEventListener("visibilitychange", notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(CHANGE_EVENT, notify);
    window.removeEventListener("focus", notify);
    window.removeEventListener("pageshow", notify);
    document.removeEventListener("visibilitychange", notify);
  };
};
const serverSnapshot = () => null;
const subscribeMounted = () => () => {};

export function PublicAnalytics({ config }: { config: PublicAnalyticsConfig }) {
  const pathname = usePathname();
  const mounted = useSyncExternalStore(subscribeMounted, () => true, () => false);
  const raw = useSyncExternalStore(subscribe, () => {
    try {
      const saved = window.localStorage.getItem(config.storageKey);
      return readConsent(saved) === null ? null : saved;
    } catch { return null; }
  }, serverSnapshot);
  const [sessionRecord, setSessionRecord] = useState<string | null>(null);
  const [policy, setPolicy] = useState<AnalyticsPolicy | null>(null);
  const [defaultCapable, setDefaultCapable] = useState(false);
  const notice = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  const settings = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const record = sessionRecord ?? raw;
  const choice = readConsent(record);
  const serializedConfig = JSON.stringify(config);
  const controller = useMemo(() => mounted ? createPublicAnalytics(JSON.parse(serializedConfig) as PublicAnalyticsConfig, window) : null, [serializedConfig, mounted]);
  const eligible = mounted && (publicPage(config, window.location, pathname) !== null ||
    (config.settingsPaths?.includes(pathname) && publicPage(config, window.location, "/") !== null));
  const privacySignal = useSyncExternalStore(subscribe, () => hasPrivacySignal(window), () => false);
  const blocked = privacySignal || policy?.blocked === true;
  const selected = effectiveChoice(policy, choice, privacySignal, defaultCapable);
  const onPrivacyPage = pathname === "/privacy";

  useEffect(() => {
    if (!eligible) return;
    const abort = new AbortController();
    function checkStorage() {
      try { setDefaultCapable(canUseDefaultAnalytics(window.localStorage, config.storageKey)); }
      catch { setDefaultCapable(false); }
    }
    checkStorage();
    window.addEventListener("storage", checkStorage);
    window.addEventListener(CHANGE_EVENT, checkStorage);
    fetch("/api/website-analytics-policy", { cache: "no-store", credentials: "omit",
      referrerPolicy: "no-referrer", signal: abort.signal })
      .then(async response => response.ok ? response.json() : null)
      .then(value => {
        if (abort.signal.aborted || !value || typeof value.enabled !== "boolean" ||
          typeof value.blocked !== "boolean" || typeof value.defaultOn !== "boolean") return;
        setPolicy(value);
      })
      .catch(() => { /* Failed policy lookup must not enable analytics. */ });
    return () => {
      abort.abort();
      window.removeEventListener("storage", checkStorage);
      window.removeEventListener(CHANGE_EVENT, checkStorage);
    };
  }, [eligible, config.storageKey]);

  useEffect(() => {
    controller?.track(pathname, selected);
    return () => controller?.stop();
  }, [controller, pathname, selected]);

  useEffect(() => {
    if (!controller) return;
    let timer: number | undefined;
    function revalidate(event?: Event) {
      const storageEvent = event?.type === "storage" ? event as StorageEvent : null;
      if (storageEvent && storageEvent.key !== null && storageEvent.key !== config.storageKey) return;
      window.clearTimeout(timer);
      // A newer cross-tab choice overrides a fallback choice held only in this tab.
      if (storageEvent && sessionRecord) setSessionRecord(null);
      let current = storageEvent ? null : sessionRecord;
      if (!current) {
        try { current = window.localStorage.getItem(config.storageKey); } catch { current = null; }
      }
      const currentChoice = readConsent(current);
      // Synchronous guard on resume/storage change: never rely only on a delayed timer.
      let canDefault = false;
      try { canDefault = canUseDefaultAnalytics(window.localStorage, config.storageKey); }
      catch { /* Fail closed. */ }
      controller!.track(pathname, effectiveChoice(policy, currentChoice, hasPrivacySignal(window), canDefault));
      if (currentChoice === null) {
        if (sessionRecord) setSessionRecord(null);
        return;
      }
      if (currentChoice !== "accepted") return;
      const remaining = JSON.parse(current!).savedAt + CONSENT_LIFETIME_MS - Date.now();
      timer = window.setTimeout(revalidate, Math.min(Math.max(remaining, 1), 2_147_483_647));
    }
    // Track effect handles this render; schedule its exact expiration without a 60s grace period.
    if (record && choice === "accepted") {
      const remaining = JSON.parse(record).savedAt + CONSENT_LIFETIME_MS - Date.now();
      if (remaining > 0) timer = window.setTimeout(revalidate, Math.min(remaining, 2_147_483_647));
    }
    window.addEventListener("storage", revalidate);
    window.addEventListener("focus", revalidate);
    window.addEventListener("pageshow", revalidate);
    document.addEventListener("visibilitychange", revalidate);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("storage", revalidate);
      window.removeEventListener("focus", revalidate);
      window.removeEventListener("pageshow", revalidate);
      document.removeEventListener("visibilitychange", revalidate);
    };
  }, [record, choice, sessionRecord, config.storageKey, controller, pathname, policy]);

  useEffect(() => { if (settingsOpen) panel.current?.focus(); }, [settingsOpen]);

  function closeSettings() {
    setSettingsOpen(false);
    settings.current?.focus();
  }

  function choose(next: AnalyticsChoice) {
    if (next === "rejected") controller?.stop(true);
    let persisted = false;
    const nextRecord = encodeConsent(next);
    try {
      window.localStorage.setItem(config.storageKey, nextRecord);
      persisted = true;
    } catch { /* The choice still works for this page when storage is unavailable. */ }
    setSessionRecord(persisted ? null : nextRecord);
    window.dispatchEvent(new Event(CHANGE_EVENT));
    closeSettings();
    if (persisted && next === "accepted" && controller?.wasRevoked()) window.location.reload();
  }

  if (!eligible || !policy?.enabled) return null;

  const controls = (
    <div className={styles.actions}>
      <button type="button" onClick={() => choose("rejected")}>Turn analytics off</button>
      {!blocked && <button type="button" onClick={() => choose("accepted")}>Turn analytics on</button>}
    </div>
  );

  if (onPrivacyPage) {
    return (
      <section id="website-analytics-settings" className={styles.inline} aria-label="Website analytics settings">
        <h2>Website analytics settings</h2>
        <p aria-live="polite">Analytics is {selected === "accepted" ? "on" : "off"} in this browser.</p>
        {blocked && <p className={styles.signal}>Your browser’s privacy preference is keeping analytics off.</p>}
        {controls}
      </section>
    );
  }
  if (policy.defaultOn) {
    if (blocked || choice !== null || !defaultCapable) return null;
    return (
      <div ref={notice} className={styles.notice}>
        <span>We use optional cookies to measure visits to our public site. <a href={config.privacyHref}>Privacy &amp; analytics settings</a></span>
        <button type="button" aria-label="Dismiss analytics notice" onClick={() => { if (notice.current) notice.current.hidden = true; }}>×</button>
      </div>
    );
  }
  return (
    <div className={styles.root}>
      {settingsOpen && (
        <section id={panelId} ref={panel} tabIndex={-1} className={styles.panel} aria-label="Cookie preferences"
          onKeyDown={(event) => { if (event.key === "Escape") closeSettings(); }}>
          <p>Website analytics is optional. <a href={config.privacyHref}>Read about website analytics</a>.</p>
          {blocked && <p className={styles.signal}>Your browser’s privacy preference is keeping optional cookies off.</p>}
          <div className={styles.actions}>
            <button type="button" onClick={() => choose("rejected")}>Reject cookies</button>
            {!blocked && <button type="button" onClick={() => choose("accepted")}>Accept cookies</button>}
          </div>
        </section>
      )}
      <button ref={settings} type="button" className={styles.settings} aria-controls={settingsOpen ? panelId : undefined}
        aria-expanded={settingsOpen} onClick={() => setSettingsOpen(!settingsOpen)}>Cookies</button>
    </div>
  );
}
