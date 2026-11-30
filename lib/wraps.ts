import type { EarningsEvent, IpoEvent } from "@/lib/providers/finnhub";
import type { StoredCalendar } from "@/lib/market/calendar";
import { geoTags, selectMix } from "@/lib/news/mix";
import type { WireCluster } from "@/lib/news/read";

/**
 * Evening Wrap and Weekly Outlook (global repositioning §6.3; owner decision
 * 2026-11-30: built from stored data, without AI). PURE builders over values
 * the site already holds — stored prices, daily series, the stored earnings and
 * IPO calendar and the ranked wire. No narrative is generated: every line is a
 * stored figure with its stamp, a calendar entry with its source, or a story
 * headline with its link. Sections with nothing real are left out.
 */
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const DOHA_OFFSET = 3 * HOUR; // Asia/Qatar is UTC+3 all year.

/** PURE: the Doha calendar date (YYYY-MM-DD) of an instant. */
export function dohaDate(t: number): string {
  return new Date(t + DOHA_OFFSET).toISOString().slice(0, 10);
}

/** PURE: the most recent 07:00 Doha at or before `now` (the morning brief's cut-off). */
export function lastMorningCutoff(now: number): number {
  const today7 = Date.parse(`${dohaDate(now)}T07:00:00+03:00`);
  return now >= today7 ? today7 : today7 - DAY;
}

/** PURE: the Sunday (Doha) that starts the week containing `now`. */
export function weekStart(now: number): string {
  const d = new Date(Date.parse(`${dohaDate(now)}T12:00:00Z`));
  d.setUTCDate(d.getUTCDate() - d.getUTCDay());
  return d.toISOString().slice(0, 10);
}

export interface WrapStory {
  title: string;
  slug: string;
  sourceCount: number;
}

const toStory = (c: WireCluster): WrapStory => ({
  title: c.title,
  slug: c.slug,
  sourceCount: c.sourceCount,
});

export interface EveningWrapStories {
  /** Since the morning brief's cut-off, following the content mix. */
  today: WrapStory[];
  /** Gulf stories of the day, for tomorrow's GCC open. */
  gulf: WrapStory[];
  since: string;
}

/** PURE: the Evening Wrap's story lists. */
export function eveningWrapStories(
  wire: WireCluster[],
  now: number,
): EveningWrapStories {
  const since = lastMorningCutoff(now);
  const window = wire.filter((c) => {
    const t = Date.parse(c.eventTime);
    return Number.isFinite(t) && t > since && t <= now + HOUR && c.section !== "eureka";
  });
  const today = selectMix(window, 6).picks;
  const shown = new Set(today.map((c) => c.slug));
  const gulf = window
    .filter((c) => geoTags(c).primary !== "global" && !shown.has(c.slug))
    .slice(0, 4);
  return {
    today: today.map(toStory),
    gulf: gulf.map(toStory),
    since: new Date(since).toISOString(),
  };
}

export interface WeeklyOutlook {
  weekOf: string;
  /** Earnings in the next 7 days for covered companies (null: no calendar stored). */
  earnings: EarningsEvent[] | null;
  /** IPOs dated in the next 7 days (null: no calendar stored). */
  ipos: IpoEvent[] | null;
  calendarFetchedAt: string | null;
  /** Last week's ranked stories, following the content mix. */
  lastWeek: WrapStory[];
}

/** PURE: the Weekly Outlook from the stored calendar and the wire. */
export function weeklyOutlook(
  wire: WireCluster[],
  calendar: StoredCalendar | null,
  now: number,
): WeeklyOutlook {
  const from = dohaDate(now);
  const to = dohaDate(now + 7 * DAY);
  const inWeek = (d: string) => d >= from && d <= to;
  const week = wire.filter((c) => {
    const t = Date.parse(c.eventTime);
    return (
      Number.isFinite(t) &&
      now - t <= 7 * DAY &&
      t <= now + HOUR &&
      c.section !== "eureka"
    );
  });
  return {
    weekOf: weekStart(now),
    earnings: calendar?.earnings
      ? calendar.earnings.filter((e) => inWeek(e.date))
      : null,
    ipos: calendar?.ipos ? calendar.ipos.filter((i) => inWeek(i.date)) : null,
    calendarFetchedAt: calendar?.fetchedAt ?? null,
    lastWeek: selectMix(week, 8).picks.map(toStory),
  };
}
