/**
 * GCC index provider interface (Mizaan 2.0 Workstream 3, master prompt §6.4).
 *
 * Gulf index levels (QSE, Tadawul, ADX, DFM, Boursa Kuwait) need a licensed
 * end-of-day or 15-minute-delayed feed, which Mizaan has not contracted
 * (docs/GCC-DATA-PROVIDERS.md; a paid feed needs the owner's named approval
 * with its monthly cost). Until then the selected provider is "none", nothing
 * is fetched, and the GCC tab reads "GCC index data coming soon".
 *
 * When a vendor is contracted, add its adapter to ADAPTERS (this file is the
 * only place a GCC vendor URL may appear) and set GCC_PROVIDER plus its key.
 * The EOD job writes what the adapter returns to `market:index:<symbol>`,
 * which lib/market/indices.ts already reads — no caller changes.
 */
export interface GccIndexLevel {
  /** Mizaan's index symbol: DSM, TASI, ADI, DFMGI, BKP. */
  symbol: string;
  level: number;
  change: number;
  changePct: number;
  /** ISO time of the close or delayed print. */
  asOf: string;
  /** "eod" for an end-of-day close, "delayed" for a 15-minute delayed print. */
  state: "eod" | "delayed";
  delayMinutes: number;
}

export interface GccProvider {
  /** Provider id, shown as the source on every value. */
  id: string;
  /** True when the env vars it needs are set. */
  configured(): boolean;
  /** Latest level per index; [] when unavailable. Never throws. */
  indices(symbols: readonly string[]): Promise<GccIndexLevel[]>;
}

/** No licensed feed: fetches nothing. */
export const noneProvider: GccProvider = {
  id: "none",
  configured: () => false,
  indices: async () => [],
};

/** STUB: adapters for contracted vendors are added here (none yet). */
const ADAPTERS: Readonly<Record<string, GccProvider>> = {
  none: noneProvider,
};

/** The provider named by GCC_PROVIDER, or "none" when unset or unknown. */
export function gccProvider(
  env: Readonly<Record<string, string | undefined>> = process.env,
): GccProvider {
  const id = (env.GCC_PROVIDER ?? "none").trim().toLowerCase();
  const p = ADAPTERS[id] ?? noneProvider;
  return p.configured() ? p : noneProvider;
}

/** PURE: a level the site may show — finite, positive, with a parseable time. */
export function validLevel(l: GccIndexLevel): boolean {
  return (
    Number.isFinite(l.level) &&
    l.level > 0 &&
    Number.isFinite(l.change) &&
    Number.isFinite(l.changePct) &&
    Number.isFinite(Date.parse(l.asOf))
  );
}
