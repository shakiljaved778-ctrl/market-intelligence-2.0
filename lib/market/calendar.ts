import { cacheGet, cachePut } from "@/lib/cache/swr";
import { getSnapshot, putSnapshot } from "@/lib/db/queries/snapshots";
import { flag } from "@/lib/flags";
import { INSTRUMENTS } from "@/content/instruments";
import {
  finnhubEarningsCalendar,
  finnhubIpoCalendar,
  type EarningsEvent,
  type IpoEvent,
} from "@/lib/providers/finnhub";

/**
 * Earnings and IPO calendars (brief §5, 2026-11-28; behind the "calendar"
 * flag). The macro job fetches them from Finnhub every few hours and keeps one
 * copy in KV; pages read only that copy. Earnings are limited to companies in
 * Mizaan's universe, so the list is about names readers follow. Nothing here
 * is estimated: estimates shown are Finnhub's consensus figures, labelled so.
 */
export const CALENDAR_KEY = "calendar:v1";
export const EARNINGS_AHEAD_DAYS = 14;
export const IPO_BACK_DAYS = 7;
export const IPO_AHEAD_DAYS = 30;
/** v3 Phase 2: results reported in the past week, for /data/earnings (beat/miss). */
export const RESULTS_BACK_DAYS = 7;

export interface StoredCalendar {
  fetchedAt: string;
  source: "Finnhub";
  earnings: EarningsEvent[] | null;
  ipos: IpoEvent[] | null;
  /**
   * v3 Phase 2: results already reported in the last RESULTS_BACK_DAYS days
   * by companies in the universe (with Finnhub's actual and consensus EPS).
   * Absent on copies stored before this field existed.
   */
  results?: EarningsEvent[] | null;
}

/** PURE: reported results for names we cover from the past week, newest first. */
export function recentResults(
  rows: EarningsEvent[],
  universe: Set<string>,
  now: number,
): EarningsEvent[] {
  const today = day(now);
  const from = day(now - RESULTS_BACK_DAYS * 86_400_000);
  return rows
    .filter(
      (r) =>
        universe.has(r.symbol.toUpperCase()) &&
        r.date >= from &&
        r.date <= today &&
        r.epsActual !== null &&
        r.epsActual !== undefined,
    )
    .sort((a, b) => b.date.localeCompare(a.date) || a.symbol.localeCompare(b.symbol));
}

/**
 * PURE: how reported EPS compares with the consensus estimate. Null when
 * either is missing. "In line" within half a cent.
 */
export function epsVerdict(
  e: Pick<EarningsEvent, "epsActual" | "epsEstimate">,
): "beat" | "miss" | "in line" | null {
  if (e.epsActual == null || e.epsEstimate == null) return null;
  const d = e.epsActual - e.epsEstimate;
  if (Math.abs(d) < 0.005) return "in line";
  return d > 0 ? "beat" : "miss";
}

const day = (t: number) => new Date(t).toISOString().slice(0, 10);

/** PURE: upcoming earnings for names we cover, soonest first. */
export function earningsForUniverse(
  rows: EarningsEvent[],
  universe: Set<string>,
  now: number,
): EarningsEvent[] {
  const today = day(now);
  return rows
    .filter((r) => universe.has(r.symbol.toUpperCase()) && r.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.symbol.localeCompare(b.symbol));
}

/** PURE: IPOs from the past week and the coming month, newest first. */
export function iposInWindow(rows: IpoEvent[], now: number): IpoEvent[] {
  const from = day(now - IPO_BACK_DAYS * 86_400_000);
  const to = day(now + IPO_AHEAD_DAYS * 86_400_000);
  return rows
    .filter((r) => r.date >= from && r.date <= to && (r.name ?? r.symbol))
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Job side: fetch both calendars and store the copy pages read. */
export async function refreshCalendars(now: number = Date.now()): Promise<number> {
  const universe = new Set(
    INSTRUMENTS.filter((i) => i.assetClass === "equity").map((i) => i.symbol),
  );
  const [earn, ipo] = await Promise.all([
    // From a week back, so the past week's reported results come in the same call.
    finnhubEarningsCalendar(
      day(now - RESULTS_BACK_DAYS * 86_400_000),
      day(now + EARNINGS_AHEAD_DAYS * 86_400_000),
    ),
    finnhubIpoCalendar(
      day(now - IPO_BACK_DAYS * 86_400_000),
      day(now + IPO_AHEAD_DAYS * 86_400_000),
    ),
  ]);
  if (earn === null && ipo === null) return 0;
  const prev =
    (await cacheGet<StoredCalendar>(CALENDAR_KEY)) ??
    (await getSnapshot<StoredCalendar>(CALENDAR_KEY))?.payload ??
    null;
  const stored: StoredCalendar = {
    fetchedAt: new Date(now).toISOString(),
    source: "Finnhub",
    // Keep the last good copy of a calendar the provider did not answer.
    earnings: earn
      ? earningsForUniverse(earn, universe, now)
      : (prev?.earnings ?? null),
    ipos: ipo ? iposInWindow(ipo, now) : (prev?.ipos ?? null),
    results: earn ? recentResults(earn, universe, now) : (prev?.results ?? null),
  };
  await cachePut(CALENDAR_KEY, 3 * 24 * 60 * 60, stored);
  // v3 L8: also a durable copy, so instances without a shared KV can read it.
  await putSnapshot(CALENDAR_KEY, stored, new Date(now));
  return (stored.earnings?.length ?? 0) + (stored.ipos?.length ?? 0);
}

/** Page side: the stored copy, re-filtered to today. */
export async function readCalendars(
  now: number = Date.now(),
): Promise<StoredCalendar | null> {
  let c = await cacheGet<StoredCalendar>(CALENDAR_KEY);
  // v3 L8 (`trustV3`): without a shared KV most instances have no copy in
  // memory; read the durable one the job wrote to Postgres.
  if (!c && (flag("trustV3") || flag("dataV3")))
    c = (await getSnapshot<StoredCalendar>(CALENDAR_KEY))?.payload ?? null;
  if (!c) return null;
  const today = day(now);
  return {
    ...c,
    earnings: c.earnings?.filter((e) => e.date >= today) ?? null,
    ipos: c.ipos ? iposInWindow(c.ipos, now) : null,
  };
}
