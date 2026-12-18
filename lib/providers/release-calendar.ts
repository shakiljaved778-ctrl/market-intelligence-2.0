import { EDGAR_USER_AGENT } from "@/lib/curation/edgar";
import { feedTimeout } from "@/lib/curation/feed-timeout";
import { isAllowed } from "@/lib/curation/robots";

/**
 * Official economic-release schedules (Mizaan 2.0 §8.5): the agencies' own
 * published calendars, free and without keys. The ONLY place these URLs are
 * fetched; scheduled jobs only, results stored in KV (never on page render).
 * robots.txt is checked before every fetch.
 */
export const RELEASE_SOURCES = {
  bls: "https://www.bls.gov/schedule/news_release/bls.ics",
  fomc: "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm",
  ecb: "https://www.ecb.europa.eu/press/calendars/mgcgc/html/index.en.html",
  bea: "https://www.bea.gov/news/schedule",
} as const;

/** Fetch one official page as text (robots-checked); null on any failure. */
export async function fetchOfficialText(
  url: string,
): Promise<{ status: number; type: string; text: string } | null> {
  try {
    if (!(await isAllowed(url)))
      return { status: 0, type: "robots-disallowed", text: "" };
    const res = await fetch(url, {
      headers: {
        "user-agent": EDGAR_USER_AGENT,
        accept: "text/calendar,text/html,*/*",
      },
      cache: "no-store",
      ...feedTimeout(),
    });
    return {
      status: res.status,
      type: res.headers.get("content-type") ?? "",
      text: res.ok ? await res.text() : "",
    };
  } catch (err) {
    console.warn(`[releases] ${url} failed:`, err);
    return null;
  }
}

export interface Release {
  /** ISO time (UTC) of the release or decision. */
  at: string;
  agency: "BLS" | "BEA" | "Federal Reserve" | "ECB";
  title: string;
  /** "release" = statistics; "policy" = a central-bank rate decision. */
  kind: "release" | "policy";
  /** The agency page the date comes from. */
  source: string;
}

/** UTC instant for a wall-clock time in an IANA zone (DST-aware). */
export function zonedToUtc(
  y: number,
  mo: number,
  d: number,
  h: number,
  mi: number,
  tz: string,
): Date {
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  const p = Object.fromEntries(
    fmt.formatToParts(new Date(guess)).map((x) => [x.type, x.value]),
  );
  const asIfUtc = Date.UTC(+p.year!, +p.month! - 1, +p.day!, +p.hour!, +p.minute!);
  return new Date(guess - (asIfUtc - guess));
}

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];
const monthIndex = (name: string) =>
  MONTHS.findIndex((m) => m.startsWith(name.trim().toLowerCase().slice(0, 3))) + 1;

const decode = (s: string) =>
  s
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#0?39;|&rsquo;/g, "’")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** PURE: BLS iCalendar (VEVENT DTSTART;TZID=US-Eastern + SUMMARY). */
export function parseBlsIcs(text: string): Release[] {
  const unfolded = text.replace(/\r?\n[ \t]/g, "");
  return unfolded
    .split("BEGIN:VEVENT")
    .slice(1)
    .flatMap((ev): Release[] => {
      const dt = /DTSTART[^:\n]*:(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})/.exec(ev);
      const sum = /\nSUMMARY:(.+)/.exec(ev);
      if (!dt || !sum) return [];
      const at = zonedToUtc(
        +dt[1]!,
        +dt[2]!,
        +dt[3]!,
        +dt[4]!,
        +dt[5]!,
        "America/New_York",
      );
      return [
        {
          at: at.toISOString(),
          agency: "BLS",
          title: sum[1]!.trim().replace(/\\,/g, ","),
          kind: "release",
          source: RELEASE_SOURCES.bls,
        },
      ];
    });
}

/**
 * PURE: the Fed's FOMC calendar page. Each "<year> FOMC Meetings" panel lists
 * rows of month ("March", "Apr/May") and days ("17-18*", "30-1"); the
 * decision is the last day, with the statement at 2:00 pm New York time.
 */
export function parseFomc(html: string): Release[] {
  const out: Release[] = [];
  const parts = html.split(/(\d{4}) FOMC Meetings/);
  for (let i = 1; i < parts.length; i += 2) {
    const year = Number(parts[i]);
    const body = parts[i + 1] ?? "";
    const rows = body.split('row fomc-meeting"').slice(1);
    for (const row of rows) {
      const month = /fomc-meeting__month[^>]*>\s*<strong>([^<]+)<\/strong>/.exec(
        row,
      )?.[1];
      const days = /fomc-meeting__date[^>]*>([^<]+)</.exec(row)?.[1];
      if (!month || !days) continue;
      const lastMonth = month.split("/").at(-1)!;
      const lastDay = Number(
        days
          .replace(/[^0-9-]/g, "")
          .split("-")
          .at(-1),
      );
      const mo = monthIndex(lastMonth);
      if (!mo || !Number.isFinite(lastDay) || lastDay < 1) continue;
      out.push({
        at: zonedToUtc(year, mo, lastDay, 14, 0, "America/New_York").toISOString(),
        agency: "Federal Reserve",
        title: `FOMC rate decision${/\*/.test(days) ? " and economic projections" : ""}`,
        kind: "policy",
        source: RELEASE_SOURCES.fomc,
      });
    }
  }
  return out;
}

/**
 * PURE: the ECB's meeting calendar (<dt>DD/MM/YYYY</dt><dd>…</dd>). A
 * monetary-policy decision is the meeting's last day, announced at 14:15
 * Frankfurt time; non-monetary meetings are left out.
 */
export function parseEcb(html: string): Release[] {
  const out: Release[] = [];
  const re = /<dt>\s*(\d{2})\/(\d{2})\/(\d{4})\s*<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g;
  for (const m of html.matchAll(re)) {
    const text = decode(m[4]!);
    if (!/monetary policy meeting/i.test(text) || /non-monetary/i.test(text)) continue;
    if (/\(Day 1\)/i.test(text)) continue;
    out.push({
      at: zonedToUtc(+m[3]!, +m[2]!, +m[1]!, 14, 15, "Europe/Berlin").toISOString(),
      agency: "ECB",
      title: "ECB monetary policy decision",
      kind: "policy",
      source: RELEASE_SOURCES.ecb,
    });
  }
  return out;
}

/**
 * PURE: BEA's release schedule table (release-date "December 18", time
 * "8:30 AM", release-title). The page lists the current year's remaining
 * releases without the year, so a date more than a week past `now` is taken
 * as next year.
 */
export function parseBea(html: string, now: Date = new Date()): Release[] {
  const out: Release[] = [];
  const re =
    /class="release-date">([A-Za-z]+) (\d{1,2})<\/div>\s*<small[^>]*>(\d{1,2}):(\d{2}) (AM|PM)<\/small>[\s\S]*?class="release-title[^>]*>([\s\S]*?)<\/td>/g;
  for (const m of html.matchAll(re)) {
    const mo = monthIndex(m[1]!);
    if (!mo) continue;
    let h = Number(m[3]) % 12;
    if (m[5] === "PM") h += 12;
    let year = now.getUTCFullYear();
    let at = zonedToUtc(year, mo, Number(m[2]), h, Number(m[4]), "America/New_York");
    if (at.getTime() < now.getTime() - 7 * 86_400_000) {
      year += 1;
      at = zonedToUtc(year, mo, Number(m[2]), h, Number(m[4]), "America/New_York");
    }
    out.push({
      at: at.toISOString(),
      agency: "BEA",
      title: decode(m[6]!),
      kind: "release",
      source: RELEASE_SOURCES.bea,
    });
  }
  return out;
}

export interface StoredReleases {
  releases: Release[];
  /** Releases parsed per agency in the last refresh (0 = that page failed). */
  counts: Record<string, number>;
  fetchedAt: string;
}

export const RELEASES_KEY = "calendar:releases:v1";
const RELEASES_TTL = 4 * 24 * 60 * 60;

/** PURE: one sorted list for [now − 1 day, now + days], duplicates removed. */
export function upcomingReleases(all: Release[], now: Date, days = 90): Release[] {
  const from = now.getTime() - 86_400_000;
  const to = now.getTime() + days * 86_400_000;
  const seen = new Set<string>();
  return all
    .filter((r) => {
      const t = Date.parse(r.at);
      const k = `${r.agency}|${r.at}|${r.title}`;
      if (!(t >= from && t <= to) || seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}

/** Job side: fetch all four official calendars, parse and store. Never throws. */
export async function refreshReleases(now: Date = new Date()): Promise<StoredReleases> {
  const parsers: [keyof typeof RELEASE_SOURCES, (t: string) => Release[]][] = [
    ["bls", parseBlsIcs],
    ["fomc", parseFomc],
    ["ecb", parseEcb],
    ["bea", (t) => parseBea(t, now)],
  ];
  const counts: Record<string, number> = {};
  const all: Release[] = [];
  for (const [id, parse] of parsers) {
    const r = await fetchOfficialText(RELEASE_SOURCES[id]);
    const got = r && r.status === 200 ? upcomingReleases(parse(r.text), now) : [];
    counts[id] = got.length;
    all.push(...got);
  }
  const stored: StoredReleases = {
    releases: upcomingReleases(all, now),
    counts,
    fetchedAt: now.toISOString(),
  };
  // Keep the last good list when every page failed.
  if (stored.releases.length > 0) {
    const { cachePut } = await import("@/lib/cache/swr");
    await cachePut(RELEASES_KEY, RELEASES_TTL, stored);
  }
  return stored;
}

/** Page side: the stored releases (no vendor call), or null. */
export async function readReleases(): Promise<StoredReleases | null> {
  const { cacheGet } = await import("@/lib/cache/swr");
  return cacheGet<StoredReleases>(RELEASES_KEY);
}
