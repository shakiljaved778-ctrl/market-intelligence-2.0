import { instrumentBySymbol } from "@/content/instruments";
import type { StoredCalendar } from "@/lib/market/calendar";

/**
 * v3 Phase 2 (`dataV3`): the stored earnings and IPO calendars as one dated
 * list, and as an iCalendar file readers can add to their own calendar. PURE.
 * Nothing is estimated: an EPS estimate shown is Finnhub's consensus, named so.
 */
export interface DataEvent {
  /** YYYY-MM-DD (the provider's date; US listings). */
  date: string;
  kind: "earnings" | "ipo";
  title: string;
  detail: string | null;
  href: string | null;
  uid: string;
}

const HOUR: Record<string, string> = {
  bmo: "before the open",
  amc: "after the close",
  dmh: "during market hours",
};

export function calendarEvents(c: StoredCalendar | null, today: string): DataEvent[] {
  if (!c) return [];
  const out: DataEvent[] = [];
  for (const e of c.earnings ?? []) {
    if (e.date < today) continue;
    const name = instrumentBySymbol(e.symbol)?.name;
    const parts = [
      e.quarter && e.year ? `Q${e.quarter} ${e.year}` : null,
      e.hour ? (HOUR[e.hour] ?? null) : null,
      e.epsEstimate != null
        ? `consensus EPS ${e.epsEstimate.toFixed(2)} (Finnhub)`
        : null,
    ].filter(Boolean);
    out.push({
      date: e.date,
      kind: "earnings",
      title: `${e.symbol}${name ? ` · ${name}` : ""} results`,
      detail: parts.length ? parts.join(" · ") : null,
      href: `/quote/${e.symbol}`,
      uid: `earnings-${e.symbol}-${e.date}@mizaan.tech`,
    });
  }
  for (const i of c.ipos ?? []) {
    if (i.date < today) continue;
    const name = i.name ?? i.symbol ?? "IPO";
    const parts = [
      i.exchange ?? null,
      i.price ? `price ${i.price}` : null,
      i.status ?? null,
    ].filter(Boolean);
    out.push({
      date: i.date,
      kind: "ipo",
      title: `IPO · ${name}${i.symbol && i.name ? ` (${i.symbol})` : ""}`,
      detail: parts.length ? parts.join(" · ") : null,
      href: null,
      uid: `ipo-${(i.symbol ?? name).replace(/[^A-Za-z0-9]+/g, "-")}-${i.date}@mizaan.tech`,
    });
  }
  return out.sort(
    (a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title),
  );
}

/** RFC 5545 text escaping. */
function esc(t: string): string {
  return t
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

/** RFC 5545 line folding at 75 octets (approximated by characters). */
function fold(line: string): string {
  const out: string[] = [];
  let rest = line;
  while (rest.length > 75) {
    out.push(rest.slice(0, 75));
    rest = ` ${rest.slice(75)}`;
  }
  out.push(rest);
  return out.join("\r\n");
}

/** PURE: an iCalendar file of all-day events. `stamp` is the generation time. */
export function toIcs(events: DataEvent[], stamp: Date, siteUrl: string): string {
  const ts = stamp
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
  const next = (d: string) => {
    const t = new Date(`${d}T00:00:00Z`);
    t.setUTCDate(t.getUTCDate() + 1);
    return t.toISOString().slice(0, 10).replace(/-/g, "");
  };
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Mizaan//Markets calendar//EN",
    "CALSCALE:GREGORIAN",
    "X-WR-CALNAME:Mizaan earnings and IPOs",
  ];
  for (const e of events) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.uid}`,
      `DTSTAMP:${ts}`,
      `DTSTART;VALUE=DATE:${e.date.replace(/-/g, "")}`,
      `DTEND;VALUE=DATE:${next(e.date)}`,
      `SUMMARY:${esc(e.title)}`,
      ...(e.detail
        ? [
            `DESCRIPTION:${esc(`${e.detail}. Source: Finnhub, via Mizaan. Dates can change; check the company's announcement.`)}`,
          ]
        : []),
      ...(e.href ? [`URL:${siteUrl}${e.href}`] : []),
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
