import { flag } from "@/lib/flags";
import { MARKETS_NOW, type NowItem, type NowTab } from "@/content/markets-now";
import { GCC_PEGS } from "@/content/gcc-pegs";
import { QAR_PER_USD, pegReviewedOn, type DisplayCurrency } from "@/lib/currency/peg";
import { formatMoney } from "@/lib/format/currency";
import { sessionFor, type SessionState } from "@/lib/format/session";
import { marketChipLabel, marketState, priceStateLabel } from "@/lib/market-state";
import { stampText, type StampInput } from "@/lib/market/provenance";
import type { Priced } from "@/lib/market/service";
import type { Quote } from "@/lib/providers/types";
import type { LevelRow } from "@/lib/market/levels";
import type { IndexLevel } from "@/lib/market/indices";
import type { MacroSeries } from "@/lib/economy/read";

/**
 * Builds the "Markets Now" panel (content/markets-now.ts) from values the site
 * already stores. PURE given its inputs, so the honesty rules are unit-tested:
 *  - a row shows a number only when a real stored value exists and is current;
 *  - otherwise it shows "—" with the reason (never a stale number as current);
 *  - each value carries its stamp, and a latency tag: "Delayed" unless the
 *    value is under LIVE_MAX_AGE_MIN old with no feed delay.
 */
export type Latency = "live" | "delayed" | "daily" | "peg";

export interface NowRow {
  key: string;
  label: string;
  via: string | null;
  value: string | null;
  /** Signed absolute change, formatted; null when not meaningful. */
  change: string | null;
  changePct: number | null;
  stamp: string | null;
  /**
   * The stamp's fields (front page enhancement E1, m3Brand): lets the homepage
   * print the time without the provider name while the tooltip keeps it.
   */
  stampInput?: StampInput | null;
  /** m3Brand (E1): the full stamp, with the provider, for the tooltip. */
  stampTitle?: string | null;
  /** ISO time or date the value refers to. */
  asOf: string | null;
  latency: Latency | null;
  /** Why there is no value (shown as the "—" tooltip). */
  gap: string | null;
  /** Recent daily values for a sparkline; empty when none are stored. */
  trend: number[];
  demo: boolean;
  /** The fund standing in for the market (v3 L1), when the row is a proxy. */
  proxy: string | null;
  /**
   * v3 (`trustV3`): the label for this value from the state of the market it
   * trades on ("At close", "Before the open · last close"…). Null when off,
   * for rows without a market (rates, pegs, daily series) and for gaps.
   */
  stateLabel: string | null;
}

export interface NowSession {
  code: string;
  label: string;
  state: SessionState;
  stateLabel: string;
}

export interface NowTabData {
  id: string;
  label: string;
  sessions: NowSession[];
  rows: NowRow[];
  /** m3Brand (E1): the tab's one session line, e.g. "Close, 17 Dec". */
  sessionLine?: string | null;
}

export interface NowInputs {
  quotes: Map<string, Priced<Quote>>;
  series: Map<string, MacroSeries>;
  fx: LevelRow[];
  gcc: IndexLevel[];
  trends: Record<string, number[]>;
}

/** A value older than this, or with a feed delay, is labelled "Delayed". */
export const LIVE_MAX_AGE_MIN = 20;
/**
 * A daily series whose last observation is older than this is not shown.
 * FRED publishes the EIA oil and gas series weekly, about a week behind (QA,
 * 1 Dec: Brent's latest point was 24 Nov), so 7 days would blank oil part of
 * every week; the row always shows its date and the "Daily" tag.
 */
export const SERIES_MAX_AGE_DAYS = 10;
export const NO_CURRENT_VALUE = "No current value is stored for this instrument";

function num(v: number, dp: number): string {
  return v.toLocaleString("en-US", {
    minimumFractionDigits: dp,
    maximumFractionDigits: dp,
  });
}

function signed(text: string, v: number): string {
  if (v > 0) return `+${text}`;
  if (v < 0) return `−${text}`;
  return text;
}

/** The printed stamp and the fields it came from. */
function stamped(
  s: StampInput,
  withYear = false,
): { stamp: string | null; stampInput: StampInput } {
  return { stamp: stampText(s, withYear), stampInput: s };
}

function empty(item: NowItem, gap: string): NowRow {
  return {
    key: item.key,
    label: item.label,
    via: item.via ?? null,
    value: null,
    change: null,
    changePct: null,
    stamp: null,
    asOf: null,
    latency: null,
    gap,
    trend: [],
    demo: false,
    proxy: item.proxy ?? null,
    stateLabel: null,
  };
}

/** PURE: "live" only for an undelayed value under LIVE_MAX_AGE_MIN old. */
export function latencyOf(
  asOf: string | null,
  delayMinutes: number | null,
  now: number,
): Latency {
  if (!asOf) return "delayed";
  const t = Date.parse(asOf);
  if (!Number.isFinite(t)) return "delayed";
  if ((delayMinutes ?? 0) > 0) return "delayed";
  return now - t <= LIVE_MAX_AGE_MIN * 60_000 ? "live" : "delayed";
}

function quoteRow(
  item: NowItem,
  symbol: string,
  inputs: NowInputs,
  currency: DisplayCurrency,
  now: number,
  provider?: string,
): NowRow {
  const p = inputs.quotes.get(symbol);
  const q = p?.value;
  if (!p || !q || p.status === "unavailable") return empty(item, NO_CURRENT_VALUE);
  // Only the named provider's value counts (e.g. CoinGecko for BTC: Finnhub's
  // "BTC" is a US-listed fund, not the coin). Demo values are exempt.
  if (provider && !p.demo && p.source !== provider)
    return empty(item, NO_CURRENT_VALUE);
  const digits = q.priceUsd < 10 ? 4 : 2;
  const stamp: StampInput = {
    source: p.source,
    asOf: p.asOf,
    delayMinutes: p.delayMinutes,
    status: p.status,
    demo: p.demo,
  };
  return {
    ...empty(item, ""),
    gap: null,
    value: formatMoney(q.priceUsd, currency, { maximumFractionDigits: digits }),
    change: Number.isFinite(q.change)
      ? signed(
          formatMoney(Math.abs(q.change), currency, { maximumFractionDigits: digits }),
          q.change,
        )
      : null,
    changePct: Number.isFinite(q.changePct) ? q.changePct : null,
    stamp: stampText(stamp),
    stampInput: stamp,
    asOf: p.asOf,
    latency: p.status === "eod" ? "delayed" : latencyOf(p.asOf, p.delayMinutes, now),
    trend: inputs.trends[symbol] ?? [],
    demo: p.demo,
  };
}

function seriesRow(
  item: NowItem,
  id: string,
  unit: "usd" | "pct" | "level" | "bp",
  inputs: NowInputs,
  currency: DisplayCurrency,
  now: number,
): NowRow {
  const s = inputs.series.get(id);
  const last = s?.observations.at(-1);
  if (!s || !last) return empty(item, NO_CURRENT_VALUE);
  const age = now - Date.parse(`${last.date}T00:00:00Z`);
  if (!Number.isFinite(age) || age > SERIES_MAX_AGE_DAYS * 86_400_000)
    return empty(item, NO_CURRENT_VALUE);
  const prev = s.observations.at(-2);
  const diff = prev ? last.value - prev.value : null;
  // Yields, spreads and index levels are never converted between currencies
  // (CLAUDE.md §7); only a USD price follows the display currency.
  const bp = (v: number) => `${num(Math.round(v * 100), 0)} bp`;
  const value =
    unit === "pct"
      ? `${num(last.value, 2)}%`
      : unit === "level"
        ? num(last.value, 2)
        : unit === "bp"
          ? signed(bp(Math.abs(last.value)), last.value)
          : formatMoney(last.value, currency);
  const change =
    diff === null
      ? null
      : unit === "pct"
        ? signed(`${num(Math.abs(diff), 2)} pp`, diff)
        : unit === "level"
          ? signed(num(Math.abs(diff), 2), diff)
          : unit === "bp"
            ? signed(bp(Math.abs(diff)), diff)
            : signed(formatMoney(Math.abs(diff), currency), diff);
  return {
    ...empty(item, ""),
    gap: null,
    value,
    change,
    changePct: prev && prev.value !== 0 ? (diff! / prev.value) * 100 : null,
    ...stamped({
      source: s.source,
      asOf: last.date,
      cadence: "daily",
      demo: s.demo,
    }),
    asOf: last.date,
    latency: "daily",
    trend: s.observations.slice(-30).map((o) => o.value),
    demo: s.demo,
  };
}

function fxRow(item: NowItem, symbol: string, inputs: NowInputs): NowRow {
  const r = inputs.fx.find((x) => x.symbol === symbol);
  if (!r) return empty(item, NO_CURRENT_VALUE);
  const pct = r.changePct;
  // FX rates are ratios: never converted between display currencies.
  const prev = pct !== null && pct !== -100 ? r.value / (1 + pct / 100) : null;
  const diff = prev !== null ? r.value - prev : null;
  return {
    ...empty(item, ""),
    gap: null,
    value: num(r.value, 4),
    change: diff === null ? null : signed(num(Math.abs(diff), 4), diff),
    changePct: pct,
    ...stamped({
      source: r.source,
      asOf: r.asOf,
      cadence: r.cadence,
      demo: r.demo,
    }),
    asOf: r.asOf,
    latency: "daily",
    demo: Boolean(r.demo),
  };
}

function pegRow(item: NowItem, code: string): NowRow {
  const peg = GCC_PEGS.find((p) => p.code === code);
  const perUsd = code === "QAR" ? QAR_PER_USD : (peg?.perUsd ?? null);
  // Mizaan 2.0 (§6.4): a basket peg (KWD) has no fixed rate to show, so the
  // row says what it is instead of a number.
  if (perUsd === null && peg && flag("m2Ws3"))
    return {
      ...empty(item, ""),
      gap: null,
      value: "Basket",
      via: `${peg.regime} · ${peg.authority}`,
      latency: "peg",
    };
  if (perUsd === null) return empty(item, NO_CURRENT_VALUE);
  return {
    ...empty(item, ""),
    gap: null,
    value: num(perUsd, 4),
    ...stamped(
      {
        source: peg?.authority ?? "Qatar Central Bank peg",
        asOf: pegReviewedOn,
        cadence: "pegged",
      },
      true,
    ),
    asOf: null,
    latency: "peg",
  };
}

function gccRow(
  item: NowItem,
  symbol: string,
  fallback: string,
  inputs: NowInputs,
): NowRow {
  const lvl = inputs.gcc.find((g) => g.symbol === symbol);
  if (!lvl) return empty(item, fallback);
  return {
    ...empty(item, ""),
    gap: null,
    value: num(lvl.level, 2),
    change: signed(num(Math.abs(lvl.change), 2), lvl.change),
    changePct: lvl.changePct,
    ...stamped(lvl.stamp),
    asOf: lvl.stamp.asOf,
    latency: "delayed",
    demo: Boolean(lvl.stamp.demo),
  };
}

/** PURE: one row from its config and the stored inputs. */
export function buildRow(
  item: NowItem,
  inputs: NowInputs,
  currency: DisplayCurrency,
  now: number,
): NowRow {
  const s = item.source;
  switch (s.kind) {
    case "quote":
      return quoteRow(item, s.symbol, inputs, currency, now, s.provider);
    case "series":
      return seriesRow(item, s.id, s.unit, inputs, currency, now);
    case "fx":
      return fxRow(item, s.symbol, inputs);
    case "peg":
      return pegRow(item, s.code);
    case "gccIndex":
      return gccRow(item, s.symbol, s.fallback, inputs);
    case "gap":
      return empty(item, s.reason);
  }
}

/** PURE: "via SPY ETF" → "ETF proxy · SPY"; "MSCI UK · via EWU" → "ETF proxy · MSCI UK via EWU". */
export function proxyLabel(via: string | null, proxy: string): string {
  const base = (via ?? "").replace(/\s*·?\s*via\s+[A-Z]+(\s+ETF)?\s*$/, "").trim();
  return base ? `ETF proxy · ${base} via ${proxy}` : `ETF proxy · ${proxy}`;
}

/** The market a quote row's price trades on: a coin trades 24/7, the rest are US-listed. */
export function venueOf(item: NowItem): string | null {
  if (item.source.kind !== "quote") return null;
  return item.source.provider === "coingecko" ? "CRYPTO" : "NYSE";
}

/** v3 trust labels (L1, L2) on a built row. PURE. */
function withTrust(row: NowRow, item: NowItem, now: number): NowRow {
  const venue = venueOf(item);
  return {
    ...row,
    via: row.proxy ? proxyLabel(row.via, row.proxy) : row.via,
    stateLabel:
      venue && row.value !== null
        ? priceStateLabel(venue, row.asOf, row.latency, new Date(now))
        : null,
  };
}

/**
 * PURE: every tab with its session chips and rows. With `trust` (the v3
 * `trustV3` flag) the chips come from the market-state engine and name their
 * market, proxies are labelled "ETF proxy" and each price carries the state of
 * the market it trades on (v3 L1, L2).
 */
export function buildMarketsNow(
  tabs: readonly NowTab[],
  inputs: NowInputs,
  currency: DisplayCurrency,
  now: number,
  opts: { trust?: boolean } = {},
): NowTabData[] {
  return tabs.map((t) => ({
    id: t.id,
    label: t.label,
    sessions: t.exchanges.map((e) => {
      if (opts.trust) {
        const st = marketState(e.code, new Date(now));
        const info = sessionFor(e.code, new Date(now));
        return {
          code: e.code,
          label: marketChipLabel(e.label),
          state: info.state,
          stateLabel: st.label,
        };
      }
      const info = sessionFor(e.code, new Date(now));
      return {
        code: e.code,
        label: e.label,
        state: info.state,
        stateLabel: info.label,
      };
    }),
    rows: topCoins(
      t.items,
      t.items.map((i) => {
        const row = buildRow(i, inputs, currency, now);
        return opts.trust ? withTrust(row, i, now) : row;
      }),
      inputs,
    ).flatMap((r) => (flag("m2Ws1") ? readerRow(r) : [r])),
  }));
}

/** Most coins listed on a tab (Mizaan 2.0 §6.4: CoinGecko's top 10). */
export const CRYPTO_TOP = 10;

/**
 * PURE apart from the build-time flag: with m2Ws3, a tab's CoinGecko rows are
 * the CRYPTO_TOP coins with a stored price, largest stored market cap first.
 * Other rows keep their place. Off, the rows pass through unchanged.
 */
export function topCoins(
  items: readonly NowItem[],
  rows: NowRow[],
  inputs: NowInputs,
  on: boolean = flag("m2Ws3"),
): NowRow[] {
  const isCoin = (i: NowItem) =>
    i.source.kind === "quote" && i.source.provider === "coingecko";
  if (!on || items.filter(isCoin).length <= 1) return rows;
  const cap = (i: NowItem) =>
    i.source.kind === "quote"
      ? (inputs.quotes.get(i.source.symbol)?.value?.marketCapUsd ?? -1)
      : -1;
  const coins = items
    .map((item, idx) => ({ item, row: rows[idx]! }))
    .filter((x) => isCoin(x.item) && x.row.value !== null)
    .sort((a, b) => cap(b.item) - cap(a.item))
    .slice(0, CRYPTO_TOP)
    .map((x) => x.row);
  return [...rows.filter((_, idx) => !isCoin(items[idx]!)), ...coins];
}

/** PURE: the newest intraday time among the rows (ISO), for "Last updated". */
export function lastUpdated(tabs: NowTabData[]): string | null {
  let best: number | null = null;
  for (const t of tabs)
    for (const r of t.rows) {
      if (!r.asOf || r.latency === "daily" || r.latency === "peg" || r.demo) continue;
      const v = Date.parse(r.asOf);
      if (Number.isFinite(v) && (best === null || v > best)) best = v;
    }
  return best === null ? null : new Date(best).toISOString();
}

/** Symbols and series the panel reads. */
export function nowSymbols(tabs: readonly NowTab[] = MARKETS_NOW): {
  quotes: string[];
  series: string[];
} {
  const quotes: string[] = [];
  const series: string[] = [];
  for (const t of tabs)
    for (const i of t.items) {
      if (i.source.kind === "quote") quotes.push(i.source.symbol);
      if (i.source.kind === "series") series.push(i.source.id);
    }
  return { quotes, series };
}

/**
 * Mizaan 2.0 (#10, N5): no internal wording on a public tab. A Gulf index
 * with no licensed feed reads "GCC index data coming soon"; any other row with
 * no source is hidden (logged in docs/mizaan2/CHANGELOG.md) until a source is
 * added. PURE apart from the build-time flag read by the caller.
 */
export function readerRow(r: NowRow): NowRow[] {
  if (r.value !== null || !r.gap) return [r];
  if (/licensed exchange feed/i.test(r.gap))
    return [{ ...r, gap: "GCC index data coming soon" }];
  return [];
}
