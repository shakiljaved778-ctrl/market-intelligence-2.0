import type { MarketRow } from "@/lib/market/read";

/**
 * v3 Phase 2 (`dataV3`) screener filters. PURE. Every filter reads a stored
 * value; an instrument with no stored value for a filter that needs one is
 * left out of that filter's results (never treated as zero).
 */
export interface ScreenFilters {
  sector: string;
  region: "" | "us" | "gcc" | "other";
  /** Minimum market cap in USD; 0 = any. */
  minCap: number;
  /** Maximum trailing P/E; 0 = any. Loss-makers (no or negative P/E) are left out when set. */
  maxPe: number;
  /** Minimum dividend yield in percent; 0 = any. */
  minYield: number;
}

const GCC = new Set(["QA", "SA", "AE", "KW", "BH", "OM"]);
export const CAP_OPTIONS = [1e9, 1e10, 1e11] as const;
export const PE_OPTIONS = [10, 15, 20, 30] as const;
export const YIELD_OPTIONS = [1, 2, 3, 4] as const;

const num = (v: string, allowed: readonly number[]) => {
  const n = Number(v);
  return allowed.includes(n) ? n : 0;
};

export function parseScreen(get: (k: string) => string): ScreenFilters {
  const region = get("region");
  return {
    sector: get("sector"),
    region: region === "us" || region === "gcc" || region === "other" ? region : "",
    minCap: num(get("minCap"), CAP_OPTIONS),
    maxPe: num(get("maxPe"), PE_OPTIONS),
    minYield: num(get("minYield"), YIELD_OPTIONS),
  };
}

export type Valuations = ReadonlyMap<
  string,
  { peRatio: number | null; dividendYield: number | null }
>;

export function regionOf(country: string): "us" | "gcc" | "other" {
  if (country === "US") return "us";
  return GCC.has(country) ? "gcc" : "other";
}

export function passesScreen(r: MarketRow, f: ScreenFilters, v: Valuations): boolean {
  if (f.sector && r.sector !== f.sector) return false;
  if (f.region && regionOf(r.country) !== f.region) return false;
  if (f.minCap && !(r.marketCapUsd !== null && r.marketCapUsd >= f.minCap))
    return false;
  const val = v.get(r.symbol);
  if (f.maxPe && !(val?.peRatio != null && val.peRatio > 0 && val.peRatio <= f.maxPe))
    return false;
  // Stored yields are fractions (0.025 = 2.5%).
  if (
    f.minYield &&
    !(val?.dividendYield != null && val.dividendYield * 100 >= f.minYield)
  )
    return false;
  return true;
}
