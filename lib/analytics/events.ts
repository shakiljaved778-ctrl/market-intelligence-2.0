import { REPO_SWITCHES } from "@/content/flags";
/**
 * First-party analytics (master prompt §10.7). No third-party script and no
 * personal data: an event is a name plus a few short properties, counted per
 * day on Mizaan's own server (/api/events). Nothing is sent until the reader
 * accepts in the consent banner. Behind NEXT_PUBLIC_FLAG_M2_ANALYTICS (or
 * NEXT_PUBLIC_FLAG_M2_WS7, which includes it).
 */
export const EVENTS = [
  "page_view",
  "article_read_50",
  "article_read_90",
  "quote_view",
  "chart_range_change",
  "watchlist_add",
  "alert_create",
  "newsletter_signup",
  "account_create",
  "paywall_view",
  "checkout_start",
  "subscribe",
] as const;
export type EventName = (typeof EVENTS)[number];

export const CONSENT_COOKIE = "mi_consent";

export function isEvent(x: string): x is EventName {
  return (EVENTS as readonly string[]).includes(x);
}

/** PURE: keep only short, plain property values (no free text, no identifiers). */
export function cleanProps(
  props: Record<string, unknown> = {},
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(props).slice(0, 4)) {
    if (!/^[a-z_]{1,24}$/.test(k)) continue;
    const s = String(v);
    if (/^[A-Za-z0-9._/:-]{1,64}$/.test(s)) out[k] = s;
  }
  return out;
}

function consented(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split("; ").includes(`${CONSENT_COOKIE}=1`);
}

/** Client side: record an event, only with the flag on and consent given. */
export function track(event: EventName, props?: Record<string, unknown>): void {
  // Literal env reads, so Next inlines them into the browser bundle.
  const a = process.env.NEXT_PUBLIC_FLAG_M2_ANALYTICS;
  const w = process.env.NEXT_PUBLIC_FLAG_M2_WS7;
  const on =
    a === "1" ||
    a === "true" ||
    w === "1" ||
    w === "true" ||
    (process.env.NEXT_PUBLIC_FLAGS_IGNORE_REPO !== "1" &&
      (REPO_SWITCHES.m2Analytics === true || REPO_SWITCHES.m2Ws7 === true));
  if (!on || !consented()) return;
  const body = JSON.stringify({ event, props: cleanProps(props) });
  try {
    if (navigator.sendBeacon)
      navigator.sendBeacon(
        "/api/events",
        new Blob([body], { type: "application/json" }),
      );
    else void fetch("/api/events", { method: "POST", body, keepalive: true });
  } catch {
    // Analytics must never break the page.
  }
}
