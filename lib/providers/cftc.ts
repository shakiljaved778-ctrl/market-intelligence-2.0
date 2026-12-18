import { z } from "zod";
import { cacheGet, cachePut } from "@/lib/cache/swr";
import { PROVIDER_TIMEOUT_MS } from "./timeout";

/**
 * CFTC Commitments of Traders (front page enhancement 7.2, exception E4):
 * weekly futures positioning from the CFTC's own public reporting API
 * (Socrata, no key). Free, US government data. The ONLY place a CFTC fetch
 * may target the agency.
 *
 * The report reflects positions as of Tuesday and is released on Friday. We
 * read the "legacy, futures only" dataset and show the non-commercial
 * (speculative) net position and its weekly change for five markets. Fetched
 * by the scheduled macro job at most once a day and kept in KV; pages read
 * the stored copy only (§17).
 */
const URL_BASE = "https://publicreporting.cftc.gov/resource/6dca-aqww.json";

/** The markets shown, by CFTC contract market code. */
export const COT_MARKETS = [
  { code: "13874A", label: "S&P 500 (E-mini)" },
  { code: "209742", label: "Nasdaq 100 (E-mini)" },
  { code: "067651", label: "Crude oil (WTI)" },
  { code: "088691", label: "Gold" },
  { code: "043602", label: "10-year Treasury note" },
] as const;

export interface CotRow {
  code: string;
  label: string;
  /** The exchange's own market name, as the CFTC publishes it. */
  market: string;
  /** YYYY-MM-DD: the Tuesday the positions refer to. */
  reportDate: string;
  /** Non-commercial long minus short, in contracts. */
  net: number;
  /** Change in the net position since the previous week, in contracts. */
  netChange: number;
  openInterest: number;
}

export interface StoredCot {
  rows: CotRow[];
  fetchedAt: string;
}

export const COT_KEY = "cftc:cot:v1";
/** Kept for two weeks: a missed Friday never empties the strip. */
const COT_TTL_S = 14 * 86_400;
/** Refreshed at most this often (the report is weekly). */
export const COT_REFRESH_S = 24 * 3_600;

const num = z.union([z.string(), z.number()]).transform((v) => Number(v));
const Row = z.object({
  cftc_contract_market_code: z.string(),
  market_and_exchange_names: z.string(),
  report_date_as_yyyy_mm_dd: z.string(),
  open_interest_all: num,
  noncomm_positions_long_all: num,
  noncomm_positions_short_all: num,
  change_in_noncomm_long_all: num,
  change_in_noncomm_short_all: num,
});

/** PURE: the latest report per market from the API's rows. */
export function parseCot(raw: unknown): CotRow[] {
  const rows = z.array(z.unknown()).parse(raw);
  const out = new Map<string, CotRow>();
  for (const r of rows) {
    const p = Row.safeParse(r);
    if (!p.success) continue;
    const x = p.data;
    const m = COT_MARKETS.find((k) => k.code === x.cftc_contract_market_code);
    if (!m) continue;
    const reportDate = x.report_date_as_yyyy_mm_dd.slice(0, 10);
    const prev = out.get(m.code);
    if (prev && prev.reportDate >= reportDate) continue;
    const vals = [
      x.noncomm_positions_long_all,
      x.noncomm_positions_short_all,
      x.change_in_noncomm_long_all,
      x.change_in_noncomm_short_all,
      x.open_interest_all,
    ];
    if (!vals.every(Number.isFinite)) continue;
    out.set(m.code, {
      code: m.code,
      label: m.label,
      market: x.market_and_exchange_names,
      reportDate,
      net: x.noncomm_positions_long_all - x.noncomm_positions_short_all,
      netChange: x.change_in_noncomm_long_all - x.change_in_noncomm_short_all,
      openInterest: x.open_interest_all,
    });
  }
  return COT_MARKETS.map((m) => out.get(m.code)).filter((r): r is CotRow => !!r);
}

/** Fetch the latest report from the CFTC (scheduled jobs only). */
export async function fetchCot(): Promise<CotRow[]> {
  const codes = COT_MARKETS.map((m) => `'${m.code}'`).join(",");
  const since = new Date(Date.now() - 35 * 86_400_000).toISOString().slice(0, 10);
  const params = new URLSearchParams({
    $where: `cftc_contract_market_code in(${codes}) AND report_date_as_yyyy_mm_dd >= '${since}'`,
    $order: "report_date_as_yyyy_mm_dd DESC",
    $limit: "50",
  });
  const res = await fetch(`${URL_BASE}?${params.toString()}`, {
    cache: "no-store",
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`CFTC ${res.status}`);
  return parseCot(await res.json());
}

/**
 * Refresh the stored report when it is older than COT_REFRESH_S. Returns the
 * number of markets stored this run (0 when the copy is current or the CFTC
 * did not answer — the last good copy stays).
 */
export async function refreshCot(now = Date.now()): Promise<number> {
  const have = await cacheGet<StoredCot>(COT_KEY);
  if (have && now - Date.parse(have.fetchedAt) < COT_REFRESH_S * 1000) return 0;
  const rows = await fetchCot();
  if (rows.length === 0) return 0;
  await cachePut<StoredCot>(COT_KEY, COT_TTL_S, {
    rows,
    fetchedAt: new Date(now).toISOString(),
  });
  return rows.length;
}

/** The stored report (pages). Null when nothing is stored. */
export async function readCot(): Promise<StoredCot | null> {
  return cacheGet<StoredCot>(COT_KEY);
}
