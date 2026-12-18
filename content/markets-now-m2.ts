import { flag } from "@/lib/flags";
import { MARKETS_NOW, type NowItem, type NowTab } from "@/content/markets-now";

/**
 * Mizaan 2.0 Workstream 3 (master prompt §6.4): every Markets tab filled from
 * the providers the site already uses. An ADDITIVE overlay on
 * content/markets-now.ts, which stays as it is: with NEXT_PUBLIC_FLAG_M2_WS3
 * off, `marketsNowTabs()` returns MARKETS_NOW unchanged.
 *
 * Labelling follows the index-board rules: a fund is named as the fund, a
 * country fund by its country (never as an index it does not track), a peg
 * as a peg, and a basket peg as a basket.
 */

/** Gap rows now served by a fund or a FRED series (keyed by the row they fill). */
export const M2_WS3_FILL: Readonly<Record<string, NowItem>> = {
  COMP: {
    key: "ONEQ",
    label: "Nasdaq Composite",
    via: "via ONEQ ETF",
    proxy: "ONEQ",
    source: { kind: "quote", symbol: "ONEQ" },
  },
  VIX: {
    key: "VIX",
    label: "VIX",
    via: "Cboe volatility index, daily close",
    source: { kind: "series", id: "FRED:VIXCLS", unit: "level" },
  },
  CAC: {
    key: "EWQ",
    label: "France",
    via: "MSCI France · via EWQ",
    proxy: "EWQ",
    source: { kind: "quote", symbol: "EWQ" },
  },
  SX5E: {
    key: "FEZ",
    label: "Euro Stoxx 50",
    via: "via FEZ ETF",
    proxy: "FEZ",
    source: { kind: "quote", symbol: "FEZ" },
  },
  SHCOMP: {
    key: "ASHR",
    label: "China A-shares",
    via: "CSI 300 · via ASHR",
    proxy: "ASHR",
    source: { kind: "quote", symbol: "ASHR" },
  },
  KOSPI: {
    key: "EWY",
    label: "South Korea",
    via: "MSCI Korea · via EWY",
    proxy: "EWY",
    source: { kind: "quote", symbol: "EWY" },
  },
  SILVER: {
    key: "SLV",
    label: "Silver",
    via: "via SLV ETF",
    proxy: "SLV",
    source: { kind: "quote", symbol: "SLV" },
  },
  COPPER: {
    key: "CPER",
    label: "Copper",
    via: "via CPER fund",
    proxy: "CPER",
    source: { kind: "quote", symbol: "CPER" },
  },
};

/** Rows added to the end of a tab (keyed by tab id). */
export const M2_WS3_EXTRA: Readonly<Record<string, readonly NowItem[]>> = {
  fx: [
    {
      key: "USDBHD",
      label: "USD/BHD",
      via: "official peg",
      source: { kind: "peg", code: "BHD" },
    },
    {
      key: "USDOMR",
      label: "USD/OMR",
      via: "official peg",
      source: { kind: "peg", code: "OMR" },
    },
    {
      key: "USDKWD",
      label: "USD/KWD",
      via: "basket peg",
      source: { kind: "peg", code: "KWD" },
    },
  ],
  rates: [
    {
      key: "US30Y",
      label: "US 30-yr yield",
      source: { kind: "series", id: "FRED:DGS30", unit: "pct" },
    },
    {
      key: "SOFR",
      label: "SOFR",
      via: "Secured overnight financing rate",
      source: { kind: "series", id: "FRED:SOFR", unit: "pct" },
    },
    {
      key: "US2S10S",
      label: "2s10s spread",
      via: "10-yr minus 2-yr yield",
      source: { kind: "series", id: "FRED:T10Y2Y", unit: "bp" },
    },
    ...[
      ["SOL", "Solana"],
      ["XRP", "XRP"],
      ["BNB", "BNB"],
      ["DOGE", "Dogecoin"],
      ["ADA", "Cardano"],
      ["TRX", "TRON"],
      ["LINK", "Chainlink"],
      ["AVAX", "Avalanche"],
      ["DOT", "Polkadot"],
      ["LTC", "Litecoin"],
      ["BCH", "Bitcoin Cash"],
    ].map(
      ([symbol, label]): NowItem => ({
        key: symbol!,
        label: label!,
        source: { kind: "quote", symbol: symbol!, provider: "coingecko" },
      }),
    ),
  ],
};

/** The new funds the quotes job must price (lib/jobs/tracked.ts). */
export const M2_WS3_PROXIES: readonly string[] = Object.values(M2_WS3_FILL).flatMap(
  (i) => (i.source.kind === "quote" ? [i.source.symbol] : []),
);

/** PURE: the tabs with the Workstream 3 fill applied. */
export function withWs3(tabs: readonly NowTab[]): NowTab[] {
  return tabs.map((t) => ({
    ...t,
    items: [
      ...t.items.map((i) => M2_WS3_FILL[i.key] ?? i),
      ...(M2_WS3_EXTRA[t.id] ?? []),
    ],
  }));
}

/** The Markets Now tabs for this build (the flag is read at build time). */
export function marketsNowTabs(): readonly NowTab[] {
  return flag("m2Ws3") ? withWs3(MARKETS_NOW) : MARKETS_NOW;
}
