/**
 * Front page enhancement (Phase 2, owner approval 2026-12-18): the exchange-
 * traded funds whose daily price history the EOD job keeps, for the homepage
 * market board, the sector and world bars and the Market wrap card.
 *
 * These are funds, NOT shares: they are never added to the stock universe
 * (content/instruments.ts), so a fund is never listed as a "mover". A fund's
 * price is the fund's price, not the index level — every label says "via"
 * the fund ticker. The Gulf country funds are named by country (owner
 * decision 2026-12-18), never as QSE, TASI or ADX.
 */
import { SHARIA_HISTORY_SYMBOLS } from "@/content/sharia-funds";

export interface Fund {
  symbol: string;
  /** Reader-facing label: the market or sector the fund tracks. */
  label: string;
}

/** The index funds for the market board, first in the history job. */
export const INDEX_FUNDS: readonly Fund[] = [
  { symbol: "SPY", label: "S&P 500" },
  { symbol: "QQQ", label: "Nasdaq 100" },
  { symbol: "ONEQ", label: "Nasdaq Composite" },
  { symbol: "DIA", label: "Dow Jones" },
  { symbol: "IWM", label: "Russell 2000" },
];

/** The 11 US sector funds (Select Sector SPDRs), for "Sector performance". */
export const SECTOR_FUNDS: readonly Fund[] = [
  { symbol: "XLK", label: "Technology" },
  { symbol: "XLF", label: "Financials" },
  { symbol: "XLE", label: "Energy" },
  { symbol: "XLV", label: "Health care" },
  { symbol: "XLY", label: "Consumer discretionary" },
  { symbol: "XLP", label: "Consumer staples" },
  { symbol: "XLI", label: "Industrials" },
  { symbol: "XLB", label: "Materials" },
  { symbol: "XLU", label: "Utilities" },
  { symbol: "XLRE", label: "Real estate" },
  { symbol: "XLC", label: "Communication services" },
];

/** US-listed country funds, for "World markets today". */
export const WORLD_FUNDS: readonly Fund[] = [
  { symbol: "SPY", label: "United States" },
  { symbol: "EWU", label: "United Kingdom" },
  { symbol: "EWG", label: "Germany" },
  { symbol: "EWQ", label: "France" },
  { symbol: "EWJ", label: "Japan" },
  { symbol: "MCHI", label: "China" },
  { symbol: "INDA", label: "India" },
  { symbol: "EWY", label: "South Korea" },
  { symbol: "EWH", label: "Hong Kong" },
  { symbol: "QAT", label: "Qatar" },
  { symbol: "KSA", label: "Saudi Arabia" },
  { symbol: "UAE", label: "UAE" },
];

/**
 * The ETF desk's other funds and the listed private-markets managers (front
 * page enhancement 7.1). Kept in step with content/etf-desk.ts (a test checks
 * it); listed here so this file stays the one registry of history-only
 * symbols the EOD job reads.
 */
export const ETF_DESK_EXTRA: readonly string[] = [
  "VOO",
  "VTI",
  "EFA",
  "EEM",
  "MDY",
  "IJH",
  "SMH",
  "SOXX",
  "BOTZ",
  "AGG",
  "TLT",
  "IEF",
  "LQD",
  "HYG",
  "GLD",
  "SLV",
  "USO",
  "PSP",
  "BX",
  "KKR",
  "APO",
  "CG",
];

/**
 * Every symbol whose daily history is kept, the board's funds first (they
 * fill first), then the ETF desk's; no repeats.
 */
export function fundHistorySymbols(): string[] {
  return [
    ...new Set([
      ...[...INDEX_FUNDS, ...SECTOR_FUNDS, ...WORLD_FUNDS].map((f) => f.symbol),
      ...ETF_DESK_EXTRA,
      // Front page enhancement 8.1 (m3Sharia): the Sharia-compliant funds.
      ...SHARIA_HISTORY_SYMBOLS,
    ]),
  ];
}

const FUND_SET = new Set(fundHistorySymbols());
export function isFund(symbol: string): boolean {
  return FUND_SET.has(symbol.toUpperCase());
}
