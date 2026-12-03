import {
  readSeries,
  readCommoditySeries,
  readYieldCurve,
  type MacroSeries,
  type YieldCurve,
} from "@/lib/economy/read";
import { DASHBOARD_INDICATORS, GCC_WB, WORLD_ECONOMIES } from "@/lib/economy/series";
import { dbRecentFxRates, type FxRateRow } from "@/lib/db/queries/market";
import {
  fxRowsFrom,
  readCryptoRows,
  WORLD_FX_PAIRS,
  type LevelRow,
} from "@/lib/market/levels";
import { getQuote } from "@/lib/market/service";
import { delayLabel } from "@/lib/market/provenance";
import {
  GULF_FEED_GAP,
  NO_FREE_SOURCE,
  pegRows,
  seriesRow,
  type Gap,
} from "@/lib/data/dashboards";

/**
 * v3 Phase 2 (`dataV3`) readers for the dashboards. Stored values only: no
 * vendor call on render. Each returns rows plus the gaps it cannot fill.
 */

async function series(ids: string[]): Promise<MacroSeries[]> {
  const out: MacroSeries[] = [];
  for (const id of ids) {
    const s = await readSeries(id).catch(() => null);
    if (s && !s.demo) out.push(s);
  }
  return out;
}

/** A US-listed fund standing in for an asset, labelled as a proxy. */
async function proxyRow(
  symbol: string,
  name: string,
  via: string,
): Promise<LevelRow | null> {
  const p = await getQuote(symbol).catch(() => null);
  if (!p?.value || p.status === "unavailable" || p.demo) return null;
  return {
    symbol,
    name,
    value: p.value.priceUsd,
    changePct: Number.isFinite(p.value.changePct) ? p.value.changePct : null,
    note: `ETF proxy · ${via}`,
    source: p.source ?? "",
    asOf: p.asOf ?? "",
    cadence: p.status === "eod" ? "close" : (delayLabel(p.delayMinutes ?? 0) ?? ""),
    unit: "USD",
    demo: false,
  };
}

export interface FxDashboard {
  majors: LevelRow[];
  em: LevelRow[];
  pegs: LevelRow[];
  dollar: LevelRow | null;
  gaps: Gap[];
}

export async function readFxDashboard(): Promise<FxDashboard> {
  let rates: FxRateRow[] = [];
  try {
    rates = await dbRecentFxRates("USD");
  } catch (err) {
    console.error("[data] fx read failed:", err);
  }
  const majors = [
    ...fxRowsFrom(rates),
    ...fxRowsFrom(
      rates,
      WORLD_FX_PAIRS.filter((p) => p.group === "major"),
    ),
  ];
  const em = fxRowsFrom(
    rates,
    WORLD_FX_PAIRS.filter((p) => p.group === "em"),
  );
  const pegs = pegRows();
  return {
    majors,
    em,
    pegs: pegs.rows,
    dollar: await proxyRow(
      "UUP",
      "US dollar index fund",
      "Invesco DB US Dollar Index Bullish (UUP)",
    ),
    gaps: [
      ...pegs.gaps,
      { name: "US Dollar Index (DXY) level", reason: NO_FREE_SOURCE },
    ],
  };
}

export interface CommoditiesDashboard {
  daily: LevelRow[];
  monthly: LevelRow[];
  proxies: LevelRow[];
  gaps: Gap[];
}

const MONTHLY_COMMODITIES = [
  "FRED:PNGASJPUSDM",
  "FRED:PNGASEUUSDM",
  "FRED:PCOPPUSDM",
  "FRED:PALUMUSDM",
  "FRED:PWHEAMTUSDM",
];

export async function readCommoditiesDashboard(
  now: number,
): Promise<CommoditiesDashboard> {
  const [daily, monthly, gold] = await Promise.all([
    readCommoditySeries().catch(() => [] as MacroSeries[]),
    series(MONTHLY_COMMODITIES),
    proxyRow("GLD", "Gold", "SPDR Gold Shares (GLD)"),
  ]);
  const rows = (list: MacroSeries[]) =>
    list
      .filter((s) => !s.demo)
      .map((s) => seriesRow(s, now))
      .filter((r): r is LevelRow => r !== null);
  return {
    daily: rows(daily),
    monthly: rows(monthly),
    proxies: gold ? [gold] : [],
    gaps: [
      { name: "Gold spot price (per ounce)", reason: NO_FREE_SOURCE },
      { name: "Silver", reason: NO_FREE_SOURCE },
      {
        name: "TTF and LNG daily spot prices",
        reason: `${NO_FREE_SOURCE}; the monthly averages are shown`,
      },
    ],
  };
}

export interface RatesDashboard {
  curve: YieldCurve;
  policy: LevelRow[];
  spreads: LevelRow[];
  gaps: Gap[];
}

export async function readRatesDashboard(now: number): Promise<RatesDashboard> {
  const [curve, policy, spreads] = await Promise.all([
    readYieldCurve().catch(
      (): YieldCurve => ({ points: [], asOf: null, source: null, demo: false }),
    ),
    series(["FRED:FEDFUNDS", "FRED:ECBDFR"]),
    series(["FRED:T10Y2Y", "FRED:T10Y3M", "FRED:MORTGAGE30US"]),
  ]);
  const rows = (list: MacroSeries[]) =>
    list.map((s) => seriesRow(s, now)).filter((r): r is LevelRow => r !== null);
  return {
    curve: curve.demo ? { points: [], asOf: null, source: null, demo: false } : curve,
    policy: rows(policy),
    spreads: rows(spreads),
    gaps: [
      {
        name: "Bank of England, Bank of Japan and other policy rates",
        reason: NO_FREE_SOURCE,
      },
      { name: "Gulf interbank rates (SAIBOR, EIBOR, QIBOR)", reason: NO_FREE_SOURCE },
    ],
  };
}

export async function readCryptoDashboard(): Promise<LevelRow[]> {
  return (await readCryptoRows(20).catch(() => [] as LevelRow[])).filter(
    (r) => !r.demo,
  );
}

export interface CountryDashboard {
  region: string;
  name: string;
  gulf: boolean;
  /** One row per indicator, in DASHBOARD_INDICATORS order; null = not published. */
  cells: { indicator: string; label: string; row: LevelRow | null }[];
}

/** Country dashboards: the six world economies, then the six GCC economies. */
export async function readEconomyDashboards(now: number): Promise<CountryDashboard[]> {
  const countries = [
    ...WORLD_ECONOMIES.map(([iso3, region, name]) => ({
      iso3,
      region,
      name,
      gulf: false,
    })),
    ...GCC_WB.map(([iso3, region, name]) => ({ iso3, region, name, gulf: true })),
  ];
  const out: CountryDashboard[] = [];
  for (const c of countries) {
    const cells: CountryDashboard["cells"] = [];
    for (const ind of DASHBOARD_INDICATORS) {
      const s = await readSeries(`WB:${c.iso3}:${ind.code}`).catch(() => null);
      cells.push({
        indicator: ind.code,
        label: ind.label,
        row: s && !s.demo ? seriesRow(s, now, { name: ind.label }) : null,
      });
    }
    out.push({ region: c.region, name: c.name, gulf: c.gulf, cells });
  }
  return out;
}

export { GULF_FEED_GAP };
