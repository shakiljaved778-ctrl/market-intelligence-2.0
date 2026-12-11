import type { Alert } from "./types";

/**
 * Mizaan 2.0 §10.2: decide which alerts fire. PURE — the job fetches the data
 * (stored quotes, entity stories, SEC filing stories) and sends the emails.
 * An alert fires once per event: `key` identifies the event and is compared
 * with the alert's `lastKey`.
 */

export interface PriceFact {
  symbol: string;
  changePct: number;
  priceUsd: number;
  source: string;
  asOf: string;
}

export interface StoryFact {
  slug: string;
  title: string;
  eventTime: string;
}

export interface Firing {
  alertId: number;
  userId: number;
  key: string;
  /** One line for the email; figures carry their source and time. */
  line: string;
  href: string;
}

/** A price older than this is not a "move today" and never fires. */
export const PRICE_MAX_AGE_MS = 36 * 3600 * 1000;

function since(a: Alert): number {
  return Math.max(
    Date.parse(a.createdAt),
    a.lastFiredAt ? Date.parse(a.lastFiredAt) : 0,
  );
}

function pct(n: number): string {
  const sign = n > 0 ? "+" : n < 0 ? "−" : "";
  return `${sign}${Math.abs(n).toFixed(2)}%`;
}

function stamp(iso: string): string {
  return `${new Date(iso).toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

export function evaluateAlert(
  alert: Alert,
  data: { price?: PriceFact | null; stories?: StoryFact[] },
  now = Date.now(),
): Firing | null {
  if (!alert.active) return null;
  if (alert.kind === "price") {
    const p = data.price;
    if (!p || alert.thresholdPct === null) return null;
    if (now - Date.parse(p.asOf) > PRICE_MAX_AGE_MS) return null;
    if (Math.abs(p.changePct) < alert.thresholdPct) return null;
    const key = `${p.symbol}:${p.asOf.slice(0, 10)}`;
    if (key === alert.lastKey) return null;
    const dir = p.changePct > 0 ? "▲ up" : "▼ down";
    return {
      alertId: alert.id,
      userId: alert.userId,
      key,
      line:
        `${p.symbol} ${dir} ${pct(p.changePct)} at US$${p.priceUsd.toFixed(2)} ` +
        `(${p.source}, ${stamp(p.asOf)}); your alert: a move of ${alert.thresholdPct}% or more.`,
      href: `/quote/${encodeURIComponent(p.symbol)}`,
    };
  }
  const fresh = (data.stories ?? [])
    .filter((s) => Date.parse(s.eventTime) > since(alert))
    .sort((a, b) => Date.parse(b.eventTime) - Date.parse(a.eventTime));
  const top = fresh[0];
  if (!top || top.slug === alert.lastKey) return null;
  const more = fresh.length > 1 ? ` (and ${fresh.length - 1} more)` : "";
  return {
    alertId: alert.id,
    userId: alert.userId,
    key: top.slug,
    line:
      alert.kind === "filing"
        ? `New SEC filing for ${alert.target}: ${top.title}${more}`
        : `New story on ${alert.target}: ${top.title}${more}`,
    href: `/news/${top.slug}`,
  };
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** The email for one reader's firings. */
export function alertEmail(
  firings: Firing[],
  siteUrl: string,
): { subject: string; text: string; html: string } {
  const subject =
    firings.length === 1 ? "Mizaan alert" : `Mizaan alerts: ${firings.length} updates`;
  const text = [
    ...firings.map((f) => `• ${f.line}\n  ${siteUrl}${f.href}`),
    "",
    `Information only, not investment advice. Manage alerts at ${siteUrl}/account`,
  ].join("\n");
  const html = [
    "<ul>",
    ...firings.map(
      (f) =>
        `<li style="margin:6px 0"><a href="${siteUrl}${f.href}">${esc(f.line)}</a></li>`,
    ),
    "</ul>",
    `<p style="color:#868d98">Information only, not investment advice. ` +
      `<a href="${siteUrl}/account">Manage alerts</a>.</p>`,
  ].join("");
  return { subject, text, html };
}
