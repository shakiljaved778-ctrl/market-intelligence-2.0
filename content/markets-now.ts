/**
 * "Markets Now" panel (global repositioning, Phase 2; owner brief 2026-11-30
 * §4.2). Every row reads a value Mizaan ALREADY stores from its existing
 * sources — no new provider, no new fetch. Rows the current sources cannot
 * supply are listed as gaps and render "—" with the reason (audit §2,
 * docs/repositioning/00-audit.md); they never show a number.
 *
 * Labelling follows the index-board rules (content/index-board.ts): a fund is
 * named as the fund ("S&P 500 · via SPY"), a country fund by its COUNTRY, never
 * as an index it does not track, and a peg as a peg.
 */
export type NowSource =
  /**
   * A stored quote (ETF tracker or crypto) from the quotes job. `provider`
   * accepts only that provider's value: Finnhub also answers "BTC" and "ETH"
   * with US-listed funds of those tickers (QA, 2026-12-01), so the crypto rows
   * take CoinGecko's price only and show "—" otherwise.
   */
  | { kind: "quote"; symbol: string; provider?: string }
  /**
   * A stored daily macro series (FRED). "level" is a plain index level (VIX);
   * "bp" is a spread in percentage points shown in basis points (Mizaan 2.0).
   */
  | { kind: "series"; id: string; unit: "usd" | "pct" | "level" | "bp" }
  /** An ECB reference rate (lib/market/levels.ts FX pairs). */
  | { kind: "fx"; symbol: string }
  /** An official currency peg (content/gcc-pegs.ts / lib/currency/peg.ts). */
  | { kind: "peg"; code: string }
  /** A Gulf index level from a licensed feed (lib/market/indices.ts). */
  | { kind: "gccIndex"; symbol: string; fallback: string }
  /** Not available from current sources. */
  | { kind: "gap"; reason: string };

export interface NowItem {
  key: string;
  label: string;
  /** Qualifier under the label, e.g. "via SPY ETF". */
  via?: string;
  /**
   * The fund whose price stands in for this market (v3 L1): the row is an
   * "ETF proxy", not the index level. Absent for a real level or a rate.
   */
  proxy?: string;
  source: NowSource;
}

export interface NowTab {
  id: string;
  label: string;
  /** Exchanges whose session state is shown on the tab (lib/format/session.ts). */
  exchanges: { code: string; label: string }[];
  items: NowItem[];
}

const NO_SOURCE = "Not available from Mizaan's current data sources";
const GULF_FEED =
  "Gulf index levels need a licensed exchange feed, which Mizaan does not have yet";

export const MARKETS_NOW: readonly NowTab[] = [
  {
    id: "us",
    label: "US",
    exchanges: [{ code: "NYSE", label: "NYSE" }],
    items: [
      {
        key: "SPY",
        label: "S&P 500",
        via: "via SPY ETF",
        proxy: "SPY",
        source: { kind: "quote", symbol: "SPY" },
      },
      {
        key: "DIA",
        label: "Dow Jones",
        via: "via DIA ETF",
        proxy: "DIA",
        source: { kind: "quote", symbol: "DIA" },
      },
      {
        key: "QQQ",
        label: "Nasdaq 100",
        via: "via QQQ ETF",
        proxy: "QQQ",
        source: { kind: "quote", symbol: "QQQ" },
      },
      {
        key: "IWM",
        label: "Russell 2000",
        via: "via IWM ETF",
        proxy: "IWM",
        source: { kind: "quote", symbol: "IWM" },
      },
      {
        key: "COMP",
        label: "Nasdaq Composite",
        source: { kind: "gap", reason: NO_SOURCE },
      },
      { key: "VIX", label: "VIX", source: { kind: "gap", reason: NO_SOURCE } },
    ],
  },
  {
    id: "europe",
    label: "Europe",
    exchanges: [
      { code: "LSE", label: "London" },
      { code: "XETRA", label: "Frankfurt" },
    ],
    items: [
      {
        key: "EWU",
        label: "UK",
        via: "MSCI UK · via EWU",
        proxy: "EWU",
        source: { kind: "quote", symbol: "EWU" },
      },
      {
        key: "EWG",
        label: "Germany",
        via: "MSCI Germany · via EWG",
        proxy: "EWG",
        source: { kind: "quote", symbol: "EWG" },
      },
      { key: "CAC", label: "CAC 40", source: { kind: "gap", reason: NO_SOURCE } },
      {
        key: "SX5E",
        label: "Euro Stoxx 50",
        source: { kind: "gap", reason: NO_SOURCE },
      },
    ],
  },
  {
    id: "asia",
    label: "Asia",
    exchanges: [{ code: "TSE", label: "Tokyo" }],
    items: [
      {
        key: "EWJ",
        label: "Japan",
        via: "MSCI Japan · via EWJ",
        proxy: "EWJ",
        source: { kind: "quote", symbol: "EWJ" },
      },
      {
        key: "EWH",
        label: "Hong Kong",
        via: "MSCI Hong Kong · via EWH",
        proxy: "EWH",
        source: { kind: "quote", symbol: "EWH" },
      },
      {
        key: "INDA",
        label: "India",
        via: "MSCI India · via INDA",
        proxy: "INDA",
        source: { kind: "quote", symbol: "INDA" },
      },
      {
        key: "SHCOMP",
        label: "Shanghai Composite",
        source: { kind: "gap", reason: NO_SOURCE },
      },
      { key: "KOSPI", label: "KOSPI", source: { kind: "gap", reason: NO_SOURCE } },
    ],
  },
  {
    id: "gcc",
    label: "GCC",
    exchanges: [
      { code: "QSE", label: "Doha" },
      { code: "TADAWUL", label: "Riyadh" },
      { code: "ADX", label: "Abu Dhabi" },
      { code: "DFM", label: "Dubai" },
    ],
    items: [
      {
        key: "DSM",
        label: "QE General Index",
        via: "Qatar",
        source: { kind: "gccIndex", symbol: "DSM", fallback: GULF_FEED },
      },
      {
        key: "TASI",
        label: "Tadawul All Share (TASI)",
        via: "Saudi Arabia",
        source: { kind: "gccIndex", symbol: "TASI", fallback: GULF_FEED },
      },
      {
        key: "ADI",
        label: "ADX General",
        via: "Abu Dhabi",
        source: { kind: "gccIndex", symbol: "ADI", fallback: GULF_FEED },
      },
      {
        key: "DFMGI",
        label: "DFM General",
        via: "Dubai",
        source: { kind: "gccIndex", symbol: "DFMGI", fallback: GULF_FEED },
      },
      {
        key: "BKP",
        label: "Boursa Kuwait Premier",
        via: "Kuwait",
        source: { kind: "gap", reason: GULF_FEED },
      },
      {
        key: "MSX30",
        label: "MSX 30",
        via: "Oman",
        source: { kind: "gap", reason: GULF_FEED },
      },
      {
        key: "BAX",
        label: "Bahrain All Share",
        via: "Bahrain",
        source: { kind: "gap", reason: GULF_FEED },
      },
    ],
  },
  {
    id: "commodities",
    label: "Commodities",
    exchanges: [],
    items: [
      {
        key: "BRENT",
        label: "Brent crude",
        via: "per barrel",
        source: { kind: "series", id: "FRED:DCOILBRENTEU", unit: "usd" },
      },
      {
        key: "WTI",
        label: "WTI crude",
        via: "per barrel",
        source: { kind: "series", id: "FRED:DCOILWTICO", unit: "usd" },
      },
      {
        key: "NATGAS",
        label: "Natural gas",
        via: "Henry Hub, per MMBtu",
        source: { kind: "series", id: "FRED:DHHNGSP", unit: "usd" },
      },
      {
        key: "GLD",
        label: "Gold",
        via: "via GLD ETF",
        proxy: "GLD",
        source: { kind: "quote", symbol: "GLD" },
      },
      { key: "SILVER", label: "Silver", source: { kind: "gap", reason: NO_SOURCE } },
      { key: "COPPER", label: "Copper", source: { kind: "gap", reason: NO_SOURCE } },
    ],
  },
  {
    id: "fx",
    label: "FX",
    exchanges: [],
    items: [
      { key: "EURUSD", label: "EUR/USD", source: { kind: "fx", symbol: "EURUSD" } },
      { key: "GBPUSD", label: "GBP/USD", source: { kind: "fx", symbol: "GBPUSD" } },
      { key: "USDJPY", label: "USD/JPY", source: { kind: "fx", symbol: "USDJPY" } },
      { key: "USDINR", label: "USD/INR", source: { kind: "fx", symbol: "USDINR" } },
      {
        key: "USDQAR",
        label: "USD/QAR",
        via: "official peg",
        source: { kind: "peg", code: "QAR" },
      },
      {
        key: "USDSAR",
        label: "USD/SAR",
        via: "official peg",
        source: { kind: "peg", code: "SAR" },
      },
      {
        key: "USDAED",
        label: "USD/AED",
        via: "official peg",
        source: { kind: "peg", code: "AED" },
      },
      {
        key: "UUP",
        label: "US dollar",
        via: "Dollar index fund · via UUP",
        proxy: "UUP",
        source: { kind: "quote", symbol: "UUP" },
      },
    ],
  },
  {
    id: "rates",
    label: "Rates & Crypto",
    exchanges: [{ code: "CRYPTO", label: "Crypto" }],
    items: [
      {
        key: "US2Y",
        label: "US 2-yr yield",
        source: { kind: "series", id: "FRED:DGS2", unit: "pct" },
      },
      {
        key: "US10Y",
        label: "US 10-yr yield",
        source: { kind: "series", id: "FRED:DGS10", unit: "pct" },
      },
      {
        key: "BTC",
        label: "Bitcoin",
        source: { kind: "quote", symbol: "BTC", provider: "coingecko" },
      },
      {
        key: "ETH",
        label: "Ethereum",
        source: { kind: "quote", symbol: "ETH", provider: "coingecko" },
      },
    ],
  },
];
