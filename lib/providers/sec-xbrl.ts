import { z } from "zod";
import { cacheGet, cachePut } from "@/lib/cache/swr";
import { EDGAR_USER_AGENT } from "@/lib/curation/edgar";
import { feedTimeout } from "@/lib/curation/feed-timeout";
import { isAllowed } from "@/lib/curation/robots";

/**
 * SEC EDGAR XBRL "company facts" (Mizaan 2.0 §8.1): five years of annual
 * revenue, profit and earnings per share from the filings themselves. Free,
 * no key; the SEC asks for a descriptive User-Agent (EDGAR_USER_AGENT) and
 * at most 10 requests a second. The ONLY place these SEC URLs are fetched,
 * and only from the scheduled EOD job (never on page render). Results are
 * kept in KV; the quote page reads them with `readSecFacts`.
 */
const TICKERS_URL = "https://www.sec.gov/files/company_tickers.json";
const FACTS_URL = (cik: string) =>
  `https://data.sec.gov/api/xbrl/companyfacts/CIK${cik.padStart(10, "0")}.json`;

export const SEC_FACTS_TTL = 35 * 24 * 60 * 60;
const CIK_MAP_TTL = 7 * 24 * 60 * 60;
export const secFactsKey = (sym: string) => `sec:facts:v1:${sym.toUpperCase()}`;
const CIK_MAP_KEY = "sec:cik-map:v1";

export interface SecYear {
  /** Calendar year the SEC aligns the fiscal year to (its "CY" frame). */
  year: number;
  revenue: number | null;
  grossProfit: number | null;
  operatingIncome: number | null;
  netIncome: number | null;
  epsDiluted: number | null;
  grossMargin: number | null;
  operatingMargin: number | null;
  netMargin: number | null;
}

export interface SecFacts {
  symbol: string;
  cik: string;
  entityName: string;
  years: SecYear[];
  source: "SEC EDGAR XBRL";
  fetchedAt: string;
}

const Unit = z.object({
  val: z.number(),
  fy: z.number().nullable().optional(),
  form: z.string().optional(),
  frame: z.string().optional(),
});
const Concept = z.object({ units: z.record(z.string(), z.array(Unit)) });
const Facts = z.object({
  cik: z.union([z.number(), z.string()]),
  entityName: z.string(),
  facts: z
    .object({ "us-gaap": z.record(z.string(), Concept).optional() })
    .passthrough(),
});

const REVENUE = [
  "Revenues",
  "RevenueFromContractWithCustomerExcludingAssessedTax",
  "SalesRevenueNet",
  "RevenueFromContractWithCustomerIncludingAssessedTax",
];

/** Annual values by calendar-year frame ("CY2024"), for the first concept that has them. */
function annual(
  gaap: Record<string, z.infer<typeof Concept>>,
  concepts: readonly string[],
  unit: string,
): Map<number, number> {
  const out = new Map<number, number>();
  for (const name of concepts) {
    for (const u of gaap[name]?.units[unit] ?? []) {
      const m = /^CY(\d{4})$/.exec(u.frame ?? "");
      if (m && !out.has(Number(m[1]))) out.set(Number(m[1]), u.val);
    }
  }
  return out;
}

const ratio = (a: number | null, b: number | null) =>
  a !== null && b !== null && b !== 0 ? a / b : null;

/** PURE: the last `n` calendar years of annual figures from a companyfacts document. */
export function parseAnnualFacts(
  json: unknown,
  symbol: string,
  n = 5,
  now: Date = new Date(),
): SecFacts | null {
  const parsed = Facts.safeParse(json);
  if (!parsed.success) return null;
  const gaap = parsed.data.facts["us-gaap"];
  if (!gaap) return null;
  const rev = annual(gaap, REVENUE, "USD");
  const gross = annual(gaap, ["GrossProfit"], "USD");
  const op = annual(gaap, ["OperatingIncomeLoss"], "USD");
  const net = annual(gaap, ["NetIncomeLoss"], "USD");
  const eps = annual(gaap, ["EarningsPerShareDiluted"], "USD/shares");
  const years = [...new Set([...rev.keys(), ...net.keys()])]
    .sort((a, b) => b - a)
    .slice(0, n)
    .map((year): SecYear => {
      const revenue = rev.get(year) ?? null;
      const g = gross.get(year) ?? null;
      const o = op.get(year) ?? null;
      const ni = net.get(year) ?? null;
      return {
        year,
        revenue,
        grossProfit: g,
        operatingIncome: o,
        netIncome: ni,
        epsDiluted: eps.get(year) ?? null,
        grossMargin: ratio(g, revenue),
        operatingMargin: ratio(o, revenue),
        netMargin: ratio(ni, revenue),
      };
    });
  if (years.length === 0) return null;
  return {
    symbol: symbol.toUpperCase(),
    cik: String(parsed.data.cik),
    entityName: parsed.data.entityName,
    years,
    source: "SEC EDGAR XBRL",
    fetchedAt: now.toISOString(),
  };
}

const TickerMap = z.record(
  z.string(),
  z.object({ cik_str: z.number(), ticker: z.string(), title: z.string() }),
);

async function secGet(url: string): Promise<unknown | null> {
  if (!(await isAllowed(url))) {
    console.warn(`[sec] robots.txt disallows ${url}`);
    return null;
  }
  const res = await fetch(url, {
    headers: { "user-agent": EDGAR_USER_AGENT, accept: "application/json" },
    cache: "no-store",
    ...feedTimeout(),
  });
  if (!res.ok) {
    console.warn(`[sec] ${url} → HTTP ${res.status}`);
    return null;
  }
  return res.json();
}

/** Ticker → CIK, from the SEC's own list (KV, refreshed weekly). */
export async function secCik(symbol: string): Promise<string | null> {
  let map = await cacheGet<Record<string, string>>(CIK_MAP_KEY);
  if (!map) {
    const parsed = TickerMap.safeParse(await secGet(TICKERS_URL));
    if (!parsed.success) return null;
    map = Object.fromEntries(
      Object.values(parsed.data).map((r) => [
        r.ticker.toUpperCase(),
        String(r.cik_str),
      ]),
    );
    await cachePut(CIK_MAP_KEY, CIK_MAP_TTL, map);
  }
  return map[symbol.toUpperCase().replace(".", "-")] ?? null;
}

/** Fetch and parse one company's facts without storing them (read-only probe). */
export async function fetchSecFacts(symbol: string): Promise<SecFacts | null> {
  const cik = await secCik(symbol);
  return cik ? parseAnnualFacts(await secGet(FACTS_URL(cik)), symbol) : null;
}

/** Job side: fetch, parse and store one company's facts. Never throws. */
export async function refreshSecFacts(symbol: string): Promise<SecFacts | null> {
  try {
    const cik = await secCik(symbol);
    if (!cik) return null;
    const facts = parseAnnualFacts(await secGet(FACTS_URL(cik)), symbol);
    if (facts) await cachePut(secFactsKey(symbol), SEC_FACTS_TTL, facts);
    return facts;
  } catch (err) {
    console.error(`[sec] facts for ${symbol} failed:`, err);
    return null;
  }
}

/** Page side: the stored facts, or null (no vendor call). */
export async function readSecFacts(symbol: string): Promise<SecFacts | null> {
  return cacheGet<SecFacts>(secFactsKey(symbol));
}
