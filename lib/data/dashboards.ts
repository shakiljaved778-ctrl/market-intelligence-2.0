import { flag } from "@/lib/flags";
import { GCC_PEGS } from "@/content/gcc-pegs";
import { QAR_PER_USD, pegReviewedOn } from "@/lib/currency/peg";
import type { MacroSeries } from "@/lib/economy/read";
import type { LevelRow } from "@/lib/market/levels";

/**
 * v3 Phase 2 (`dataV3`): PURE building blocks for the /markets and /data
 * dashboards. Every row comes from a stored value with its source and date;
 * an instrument no current source supplies is a `Gap` with the reason, never
 * a number. Staleness is judged against how often the series is published.
 */
export interface Gap {
  name: string;
  reason: string;
}

/** A series older than this (days since its latest observation) is marked stale. */
export const STALE_AFTER_DAYS: Record<string, number> = {
  daily: 10,
  weekly: 21,
  // IMF monthly prices publish about a month after the month ends.
  monthly: 100,
  quarterly: 200,
  // World Bank annual data lags one to two years.
  annual: 900,
};

const DAY = 86_400_000;

/** PURE: is the latest observation older than its cadence allows? */
export function isStale(
  s: Pick<MacroSeries, "frequency" | "asOf">,
  now: number,
): boolean {
  if (!s.asOf) return true;
  const t = Date.parse(`${s.asOf.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(t)) return true;
  return now - t > (STALE_AFTER_DAYS[s.frequency] ?? 30) * DAY;
}

const CADENCE: Record<string, string> = {
  daily: "daily",
  weekly: "weekly",
  monthly: "monthly average",
  annual: "annual",
};

/** PURE: a stored series as a row — latest value and change on the prior observation. */
export function seriesRow(
  s: MacroSeries,
  now: number,
  opts: { symbol?: string; name?: string; href?: string } = {},
): LevelRow | null {
  const last = s.observations.at(-1);
  if (!last) return null;
  const prev = s.observations.at(-2);
  const pctUnit = s.unit.startsWith("%");
  return {
    symbol: opts.symbol ?? s.id.split(":").pop() ?? s.id,
    name: opts.name ?? s.name,
    value: last.value,
    // A rate's move is shown in points elsewhere; here a percentage change of a
    // percentage would mislead, so rates carry no change pill.
    changePct:
      pctUnit || !prev || prev.value === 0
        ? null
        : ((last.value - prev.value) / Math.abs(prev.value)) * 100,
    unit: s.unit,
    source: s.source,
    asOf: last.date,
    cadence: CADENCE[s.frequency] ?? s.frequency,
    href: opts.href,
    stale: isStale({ frequency: s.frequency, asOf: last.date }, now),
    demo: s.demo,
  };
}

/** PURE: the Gulf currency pegs as pegs — a policy rate, never a "move". */
export function pegRows(): { rows: LevelRow[]; gaps: Gap[] } {
  const rows: LevelRow[] = [];
  const gaps: Gap[] = [];
  for (const p of GCC_PEGS) {
    const perUsd = p.code === "QAR" ? QAR_PER_USD : p.perUsd;
    if (perUsd === null) {
      gaps.push({
        name: `USD / ${p.code} (${p.currency})`,
        reason: `${p.regime}; no single official rate to show`,
      });
      continue;
    }
    rows.push({
      symbol: `USD${p.code}`,
      name: `USD / ${p.code} · ${p.currency}`,
      value: perUsd,
      changePct: null,
      note: "official peg",
      source: p.authority,
      asOf: pegReviewedOn,
      cadence: "pegged",
      demo: false,
    });
  }
  return { rows, gaps };
}

/** The Gulf exchanges on /markets/gcc: session code (lib/format/session.ts) when configured. */
export const GCC_VENUES: {
  name: string;
  country: string;
  session: string | null;
  page: string | null;
}[] = [
  {
    name: "Qatar Stock Exchange",
    country: "Qatar",
    session: "QSE",
    page: "/markets/qse",
  },
  {
    name: "Saudi Exchange (Tadawul)",
    country: "Saudi Arabia",
    session: "TADAWUL",
    page: "/markets/tadawul",
  },
  {
    name: "Abu Dhabi Securities Exchange",
    country: "UAE",
    session: "ADX",
    page: "/markets/adx",
  },
  {
    name: "Dubai Financial Market",
    country: "UAE",
    session: "DFM",
    page: "/markets/dfm",
  },
  { name: "Boursa Kuwait", country: "Kuwait", session: null, page: null },
  { name: "Bahrain Bourse", country: "Bahrain", session: null, page: null },
  { name: "Muscat Stock Exchange", country: "Oman", session: null, page: null },
];

// Mizaan 2.0 (#10, N5): reader-facing wording with NEXT_PUBLIC_FLAG_M2_WS1.
export const GULF_FEED_GAP = flag("m2Ws1")
  ? "GCC index data coming soon"
  : "Needs a licensed exchange data feed, which Mizaan does not have yet";
export const NO_FREE_SOURCE = flag("m2Ws1")
  ? "Coming soon"
  : "No free source Mizaan can display";
