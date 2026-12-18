import { flag } from "@/lib/flags";
/**
 * The macro, commodity and yield-curve series Mizaan tracks. Reference config
 * only — every VALUE comes from the provider named here, fetched by the macro
 * job and stored in `macro_obs`. Nothing on a page is typed in by hand.
 */
/**
 * "world" (v3 Phase 2, 3 Dec 2026): series read only by the new /data and
 * /markets dashboards (flag `dataV3`), so the existing /economy tiles, the
 * commodity rows and the yield curve are unchanged by their arrival.
 */
export type SeriesGroup = "macro" | "commodity" | "curve" | "world";

export interface SeriesConfig {
  /** Stable id used in URLs and storage, e.g. "FRED:DGS10". */
  id: string;
  provider: "fred" | "worldbank";
  /** Provider series code (FRED id or World Bank indicator). */
  code: string;
  /** World Bank ISO3 country code. */
  country?: string;
  name: string;
  unit: string;
  frequency: "daily" | "weekly" | "monthly" | "annual";
  region: string;
  /** Source label shown beside every value. */
  source: string;
  groups: SeriesGroup[];
  /**
   * Deterministic transform applied at read time, stated in the UI:
   * yoy = percent change on the same month a year earlier; bn = value / 1e9.
   */
  transform?: "yoy" | "bn";
  /** Decimal places a value is shown to (presentation only; storage keeps the
   * provider's full value). */
  decimals?: number;
  /** Yield-curve tenor label. */
  tenor?: string;
  /** How much history the job requests and the page charts, in days. */
  historyDays: number;
}

const D = 400; // daily series: a little over a year
const M = 365 * 6; // monthly: six years (five charted + twelve months for YoY)
const A = 365 * 30; // annual

/** The six GCC economies: World Bank ISO3 code, our region code, display name. */
export const GCC_WB: [string, string, string][] = [
  ["QAT", "QA", "Qatar"],
  ["SAU", "SA", "Saudi Arabia"],
  ["ARE", "AE", "UAE"],
  ["KWT", "KW", "Kuwait"],
  ["BHR", "BH", "Bahrain"],
  ["OMN", "OM", "Oman"],
];

/** World Bank indicators tracked for every GCC economy. */
const GCC_INDICATORS: {
  code: string;
  name: (country: string) => string;
  unit: string;
  transform?: "bn";
  decimals?: number;
}[] = [
  {
    code: "NY.GDP.MKTP.CD",
    name: (c) => `${c} GDP (current USD)`,
    unit: "USD bn",
    transform: "bn",
  },
  {
    code: "NY.GDP.MKTP.KD.ZG",
    name: (c) => `${c} real GDP growth`,
    unit: "%",
    decimals: 1,
  },
  {
    code: "FP.CPI.TOTL.ZG",
    name: (c) => `${c} inflation (consumer prices)`,
    unit: "%",
    decimals: 1,
  },
];

/**
 * One series per GCC economy and indicator, ordered country by country. Ids
 * keep the existing "WB:<ISO3>:<indicator>" form, so stored GDP history and
 * indicator URLs are unchanged. A series the World Bank has no data for is
 * simply not stored (the macro job skips empty results) — never filled in.
 */
function gccWorldBankSeries(): SeriesConfig[] {
  return GCC_WB.flatMap(([iso3, region, country]) =>
    GCC_INDICATORS.map((ind) => ({
      id: `WB:${iso3}:${ind.code}`,
      provider: "worldbank" as const,
      code: ind.code,
      country: iso3,
      name: ind.name(country),
      unit: ind.unit,
      frequency: "annual" as const,
      region,
      source: "World Bank",
      groups: ["macro" as const],
      ...(ind.transform ? { transform: ind.transform } : {}),
      ...(ind.decimals !== undefined ? { decimals: ind.decimals } : {}),
      historyDays: A,
    })),
  );
}

/** Monthly IMF commodity prices and the ECB deposit rate, via FRED (v3 Phase 2). */
const WORLD_FRED: SeriesConfig[] = [
  ["PCOPPUSDM", "Copper", "USD/t"],
  ["PALUMUSDM", "Aluminium", "USD/t"],
  ["PWHEAMTUSDM", "Wheat", "USD/t"],
  ["PNGASEUUSDM", "Natural gas, Europe (TTF)", "USD/MMBtu"],
  ["PNGASJPUSDM", "LNG, Japan import price", "USD/MMBtu"],
].map(([code, name, unit]) => ({
  id: `FRED:${code}`,
  provider: "fred" as const,
  code: code!,
  name: name!,
  unit: unit!,
  frequency: "monthly" as const,
  region: "Global",
  source: "FRED (IMF primary commodity prices)",
  groups: ["world" as const],
  decimals: 2,
  historyDays: M,
}));

const ECB_RATE: SeriesConfig = {
  id: "FRED:ECBDFR",
  provider: "fred",
  code: "ECBDFR",
  name: "ECB deposit facility rate",
  unit: "%",
  frequency: "daily",
  region: "EU",
  source: "FRED (European Central Bank)",
  groups: ["world"],
  decimals: 2,
  historyDays: D,
};

/** Economies on the /data/economy dashboards besides the GCC (World Bank ISO3). */
export const WORLD_ECONOMIES: [string, string, string][] = [
  ["USA", "US", "United States"],
  ["EMU", "EU", "Euro area"],
  ["GBR", "UK", "United Kingdom"],
  ["CHN", "CN", "China"],
  ["IND", "IN", "India"],
  ["JPN", "JP", "Japan"],
];

/** World Bank indicators on the country dashboards (annual). */
export const DASHBOARD_INDICATORS: {
  code: string;
  label: string;
  unit: string;
  transform?: "bn";
  decimals: number;
}[] = [
  {
    code: "NY.GDP.MKTP.CD",
    label: "GDP (current USD)",
    unit: "USD bn",
    transform: "bn",
    decimals: 0,
  },
  { code: "NY.GDP.MKTP.KD.ZG", label: "Real GDP growth", unit: "%", decimals: 1 },
  {
    code: "FP.CPI.TOTL.ZG",
    label: "Inflation (consumer prices)",
    unit: "%",
    decimals: 1,
  },
  {
    code: "SL.UEM.TOTL.ZS",
    label: "Unemployment (ILO estimate)",
    unit: "%",
    decimals: 1,
  },
  {
    code: "BN.CAB.XOKA.GD.ZS",
    label: "Current account balance",
    unit: "% of GDP",
    decimals: 1,
  },
];

/** GCC indicators not already tracked by gccWorldBankSeries. */
const GCC_EXTRA = ["SL.UEM.TOTL.ZS", "BN.CAB.XOKA.GD.ZS"];

function worldBankDashboardSeries(): SeriesConfig[] {
  const make = (
    iso3: string,
    region: string,
    country: string,
    code: string,
  ): SeriesConfig => {
    const ind = DASHBOARD_INDICATORS.find((i) => i.code === code)!;
    return {
      id: `WB:${iso3}:${code}`,
      provider: "worldbank",
      code,
      country: iso3,
      // Lower-case the first letter unless it starts an acronym ("GDP").
      name: `${country} ${/^[A-Z]{2}/.test(ind.label) ? ind.label : ind.label.charAt(0).toLowerCase() + ind.label.slice(1)}`,
      unit: ind.unit,
      frequency: "annual",
      region,
      source: "World Bank",
      groups: ["world"],
      ...(ind.transform ? { transform: ind.transform } : {}),
      decimals: ind.decimals,
      historyDays: A,
    };
  };
  return [
    ...WORLD_ECONOMIES.flatMap(([iso3, region, country]) =>
      DASHBOARD_INDICATORS.map((ind) => make(iso3, region, country, ind.code)),
    ),
    ...GCC_WB.flatMap(([iso3, region, country]) =>
      GCC_EXTRA.map((code) => make(iso3, region, country, code)),
    ),
  ];
}

/**
 * Mizaan 2.0 Workstream 3 (§6.4): SOFR for the Rates tab and the VIX daily
 * close for the US tab. Fetched by the macro job only with
 * NEXT_PUBLIC_FLAG_M2_WS3 (no group, so no dashboard lists them).
 */
export const M2_WS3_SERIES: SeriesConfig[] = [
  {
    id: "FRED:SOFR",
    provider: "fred",
    code: "SOFR",
    name: "Secured overnight financing rate (SOFR)",
    unit: "%",
    frequency: "daily",
    region: "US",
    source: "FRED (New York Fed)",
    groups: [],
    historyDays: D,
  },
  {
    id: "FRED:VIXCLS",
    provider: "fred",
    code: "VIXCLS",
    name: "Cboe Volatility Index (VIX), close",
    unit: "index",
    frequency: "daily",
    region: "US",
    source: "FRED (Cboe)",
    groups: [],
    historyDays: D,
  },
];

/**
 * Front page enhancement 7.2 (exception E4, owner 2026-12-18): expected
 * volatility from FRED's daily closes, beside the VIX already stored —
 * three-month S&P 500, Nasdaq 100, oil and gold. Fetched by the macro job.
 */
export const M3_VOL_SERIES: SeriesConfig[] = [
  ["VXVCLS", "Cboe S&P 500 3-month volatility index, close"],
  ["VXNCLS", "Cboe Nasdaq 100 volatility index, close"],
  ["OVXCLS", "Cboe crude oil volatility index, close"],
  ["GVZCLS", "Cboe gold volatility index, close"],
].map(([code, name]) => ({
  id: `FRED:${code}`,
  provider: "fred" as const,
  code: code!,
  name: name!,
  unit: "index",
  frequency: "daily" as const,
  region: "US",
  source: "FRED (Cboe)",
  groups: [],
  historyDays: D,
}));

const WORLD_SERIES: SeriesConfig[] = [
  ...WORLD_FRED,
  ECB_RATE,
  ...worldBankDashboardSeries(),
];

export const SERIES: SeriesConfig[] = [
  {
    id: "FRED:CPIAUCSL",
    provider: "fred",
    code: "CPIAUCSL",
    name: "US CPI (year on year)",
    unit: "%",
    frequency: "monthly",
    region: "US",
    source: "FRED (BLS)",
    groups: ["macro"],
    transform: "yoy",
    historyDays: M,
  },
  {
    id: "FRED:UNRATE",
    provider: "fred",
    code: "UNRATE",
    name: "US unemployment rate",
    unit: "%",
    frequency: "monthly",
    region: "US",
    source: "FRED (BLS)",
    groups: ["macro"],
    historyDays: M,
  },
  {
    id: "FRED:FEDFUNDS",
    provider: "fred",
    code: "FEDFUNDS",
    name: "US federal funds rate",
    unit: "%",
    frequency: "monthly",
    region: "US",
    source: "FRED (Federal Reserve)",
    groups: ["macro"],
    historyDays: M,
  },
  {
    id: "FRED:MORTGAGE30US",
    provider: "fred",
    code: "MORTGAGE30US",
    name: "US 30-year mortgage rate",
    unit: "%",
    frequency: "weekly",
    region: "US",
    source: "FRED (Freddie Mac)",
    groups: ["macro"],
    historyDays: D,
  },
  {
    id: "FRED:DGS3MO",
    provider: "fred",
    code: "DGS3MO",
    name: "US 3-month Treasury yield",
    unit: "%",
    frequency: "daily",
    region: "US",
    source: "FRED (US Treasury)",
    groups: ["curve"],
    tenor: "3M",
    historyDays: D,
  },
  {
    id: "FRED:DGS1",
    provider: "fred",
    code: "DGS1",
    name: "US 1-year Treasury yield",
    unit: "%",
    frequency: "daily",
    region: "US",
    source: "FRED (US Treasury)",
    groups: ["macro", "curve"],
    tenor: "1Y",
    historyDays: D,
  },
  {
    id: "FRED:DGS2",
    provider: "fred",
    code: "DGS2",
    name: "US 2-year Treasury yield",
    unit: "%",
    frequency: "daily",
    region: "US",
    source: "FRED (US Treasury)",
    groups: ["macro", "curve"],
    tenor: "2Y",
    historyDays: D,
  },
  {
    id: "FRED:DGS5",
    provider: "fred",
    code: "DGS5",
    name: "US 5-year Treasury yield",
    unit: "%",
    frequency: "daily",
    region: "US",
    source: "FRED (US Treasury)",
    groups: ["macro", "curve"],
    tenor: "5Y",
    historyDays: D,
  },
  {
    id: "FRED:DGS10",
    provider: "fred",
    code: "DGS10",
    name: "US 10-year Treasury yield",
    unit: "%",
    frequency: "daily",
    region: "US",
    source: "FRED (US Treasury)",
    groups: ["macro", "curve"],
    tenor: "10Y",
    historyDays: D,
  },
  {
    id: "FRED:DGS30",
    provider: "fred",
    code: "DGS30",
    name: "US 30-year Treasury yield",
    unit: "%",
    frequency: "daily",
    region: "US",
    source: "FRED (US Treasury)",
    groups: ["macro", "curve"],
    tenor: "30Y",
    historyDays: D,
  },
  {
    id: "FRED:T10Y2Y",
    provider: "fred",
    code: "T10Y2Y",
    name: "US 10-year minus 2-year Treasury spread",
    unit: "pp",
    frequency: "daily",
    region: "US",
    source: "FRED (St. Louis Fed)",
    groups: ["macro"],
    historyDays: D,
  },
  {
    id: "FRED:T10Y3M",
    provider: "fred",
    code: "T10Y3M",
    name: "US 10-year minus 3-month Treasury spread",
    unit: "pp",
    frequency: "daily",
    region: "US",
    source: "FRED (St. Louis Fed)",
    groups: ["macro"],
    historyDays: D,
  },
  // Energy benchmarks — daily spot prices published by the US EIA, via FRED.
  {
    id: "FRED:DCOILBRENTEU",
    provider: "fred",
    code: "DCOILBRENTEU",
    name: "Brent crude",
    unit: "USD/bbl",
    frequency: "daily",
    region: "Global",
    source: "FRED (EIA)",
    groups: ["commodity"],
    historyDays: D,
  },
  {
    id: "FRED:DCOILWTICO",
    provider: "fred",
    code: "DCOILWTICO",
    name: "WTI crude",
    unit: "USD/bbl",
    frequency: "daily",
    region: "US",
    source: "FRED (EIA)",
    groups: ["commodity"],
    historyDays: D,
  },
  {
    id: "FRED:DHHNGSP",
    provider: "fred",
    code: "DHHNGSP",
    name: "Henry Hub natural gas",
    unit: "USD/MMBtu",
    frequency: "daily",
    region: "US",
    source: "FRED (EIA)",
    groups: ["commodity"],
    historyDays: D,
  },
  // GCC national accounts and prices — World Bank open data (annual, no key).
  ...gccWorldBankSeries(),
  // v3 Phase 2 (dataV3): monthly commodity prices, the ECB rate and country
  // dashboards. Ids were checked from the Actions runner
  // (scripts/probe-data-series.ts) because the build sandbox cannot reach FRED.
  ...WORLD_SERIES,
  ...(flag("m2Ws3") ? M2_WS3_SERIES : []),
  ...M3_VOL_SERIES,
];

export function seriesConfig(id: string): SeriesConfig | null {
  return SERIES.find((s) => s.id === id) ?? null;
}

export function seriesInGroup(group: SeriesGroup): SeriesConfig[] {
  return SERIES.filter((s) => s.groups.includes(group));
}
