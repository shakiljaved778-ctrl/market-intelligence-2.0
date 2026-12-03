import {
  exchangeTz,
  holidayAt,
  sessionFor,
  sessionTimes,
  type SessionInfo,
} from "@/lib/format/session";
import type { Latency } from "@/lib/market/markets-now";

/**
 * Market-state engine (v3 brief §5.3, Phase 1, behind the `trustV3` flag).
 * One place that says what an exchange is doing right now, and one function
 * that turns that state into the label shown next to a number — so a label
 * can never describe a different market from the value beside it (L2, 3 Dec
 * 2026: "Before the open" next to a US closing price on the Tokyo tab).
 *
 * Session times and holidays come from lib/format/session.ts (unchanged; its
 * header says where they were checked). This layer adds the states the brief
 * names on top of it:
 *  - Tokyo's lunch break, 11:30–12:30 local. Source: JPX trading hours,
 *    https://www.jpx.co.jp/english/equities/trading/domestic/01.html
 *    (morning session 9:00–11:30, afternoon 12:30–15:30 since 5 Nov 2024).
 *  - US after-hours trading, 16:00–20:00 New York. Source: NYSE hours and
 *    calendars, https://www.nyse.com/markets/hours-calendars
 * Both pages could not be fetched from the build environment on 3 Dec 2026
 * (host not reachable); re-check them before the flag is switched on.
 */
export type MarketState =
  | "pre-market"
  | "open"
  | "lunch-break"
  | "closing-auction"
  | "after-hours"
  | "closed"
  | "holiday";

export interface MarketStateInfo {
  exchange: string;
  state: MarketState;
  /** Plain label for the exchange's state, e.g. "Lunch break". */
  label: string;
  /** Holiday name when the exchange is closed for one. */
  holiday: string | null;
}

/** Lunch breaks, local [start, end] minutes after midnight. */
const LUNCH: Record<string, [number, number]> = {
  TSE: [11 * 60 + 30, 12 * 60 + 30],
};

/** Venues with an after-hours session, local [start, end] minutes. */
const AFTER_HOURS: Record<string, [number, number]> = {
  NYSE: [16 * 60, 20 * 60],
  NASDAQ: [16 * 60, 20 * 60],
};

function localMinutes(tz: string, now: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? "0");
  return (get("hour") % 24) * 60 + get("minute");
}

const within = (m: number, [a, b]: [number, number]) => m >= a && m < b;

/** PURE given `now`: the exchange's state. Unknown venues read as closed. */
export function marketState(exchange: string, now: Date = new Date()): MarketStateInfo {
  const key = (exchange ?? "").toUpperCase();
  const s: SessionInfo = sessionFor(key, now);
  const tz = exchangeTz(key);
  const base = { exchange: key, holiday: null as string | null };
  if (key === "CRYPTO") return { ...base, state: "open", label: "Trades 24/7" };
  if (!tz) return { ...base, state: "closed", label: "Session unknown" };
  const holiday = holidayAt(key, now);
  const mins = localMinutes(tz, now);
  switch (s.state) {
    case "open":
      if (LUNCH[key] && within(mins, LUNCH[key]))
        return { ...base, state: "lunch-break", label: "Lunch break" };
      return {
        ...base,
        state: "open",
        label: holiday?.closeAt ? "Open · early close" : "Open",
      };
    case "pre":
      return { ...base, state: "pre-market", label: "Before the open" };
    case "post":
      if (AFTER_HOURS[key] && within(mins, AFTER_HOURS[key]) && !holiday?.closeAt)
        return { ...base, state: "after-hours", label: "After hours" };
      return { ...base, state: "closed", label: "Closed for the day" };
    case "closed":
      if (holiday && !holiday.closeAt)
        return {
          ...base,
          state: "holiday",
          label: `Holiday · ${holiday.name}`,
          holiday: holiday.name,
        };
      return { ...base, state: "closed", label: s.label };
  }
}

/**
 * PURE: the label for a price from `exchange`, given its market's state now,
 * the price's own time and its latency. A price taken before today's open is
 * a previous close, whatever the market is doing now.
 */
export function priceStateLabel(
  exchange: string,
  asOf: string | null,
  latency: Latency | null,
  now: Date = new Date(),
): string {
  const st = marketState(exchange, now);
  const t = asOf ? Date.parse(asOf) : NaN;
  const times = sessionTimes(st.exchange, now);
  const beforeTodaysOpen =
    times !== null && Number.isFinite(t) && t < times.open.getTime();
  switch (st.state) {
    case "open":
      if (st.exchange === "CRYPTO") return latency === "live" ? "Live" : "Delayed";
      if (beforeTodaysOpen) return "Previous close · no trade yet today";
      return latency === "live" ? "Live" : "Delayed";
    case "lunch-break":
      return "Lunch break · last trade";
    case "pre-market":
      return "Before the open · last close";
    case "after-hours":
    case "closing-auction":
    case "closed":
      return "At close";
    case "holiday":
      return `Holiday (${st.holiday}) · last close shown`;
  }
}

/** A tab chip's text: the exchange's own state, named as that market's. */
export function marketChipLabel(label: string): string {
  return `${label} market`;
}
