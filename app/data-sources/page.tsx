import Link from "next/link";
import { Prose } from "@/components/layout/Prose";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta(
  "/data-sources",
  "Data sources and latency",
  "Where Mizaan's market data comes from, how often it updates, and what is real-time, delayed, daily or not available.",
);

const ROWS: { what: string; source: string; latency: string }[] = [
  {
    what: "US-listed stocks and ETFs (including the funds shown for US, European and Asian indices, gold and the dollar)",
    source: "Finnhub (with FMP, Polygon, EODHD and Alpha Vantage as fallbacks)",
    latency:
      "Fetched every 15 minutes in the US session and hourly otherwise; each value shows the time it refers to and any delay the provider reports.",
  },
  {
    what: "Crypto (Bitcoin, Ether and others)",
    source: "CoinGecko",
    latency: "Fetched with the stock quotes; change is over 24 hours.",
  },
  {
    what: "Exchange rates (EUR, GBP, JPY, INR and others against the US dollar)",
    source: "European Central Bank reference rates, via Frankfurter",
    latency: "Daily fixing, published once each business day.",
  },
  {
    what: "Gulf currency pegs (QAR, SAR, AED and others)",
    source: "Official central-bank pegs",
    latency: "Fixed by policy; shown as a peg, not a market rate.",
  },
  {
    what: "US Treasury yields, Brent and WTI crude, Henry Hub natural gas, US economic data",
    source: "FRED (Federal Reserve Bank of St. Louis)",
    latency:
      "Daily or slower: Treasury yields are usually one business day behind; the EIA oil and gas prices are published weekly, about a week behind. Shown for up to 10 days, always with their date.",
  },
  {
    what: "Earnings and IPO calendars (US listings)",
    source: "Finnhub",
    latency: "Refreshed every few hours; each list shows when it was fetched.",
  },
];

const GAPS = [
  "Gulf index levels (QE Index, TASI, ADX, DFM, Boursa Kuwait, MSX 30, Bahrain All Share) and Gulf share prices: these need a licensed exchange feed, which Mizaan does not have yet.",
  'True index levels for the S&P 500, Dow, Nasdaq, FTSE, DAX, Nikkei, Hang Seng and others: we show the price of a fund that tracks each market, labelled "via" the fund, never as the index level.',
  "VIX, Nasdaq Composite, Shanghai Composite, CAC 40, Euro Stoxx 50, KOSPI, silver and copper.",
  "An economic calendar (data releases and central-bank meetings) and GCC IPO dates.",
];

/** Data sources and latency (global repositioning §8.1). */
export default function DataSourcesPage() {
  return (
    <Prose eyebrow="trust" title="Data sources and latency">
      <p>
        Every figure on Mizaan names its source and the time it refers to. Pages never
        fetch data while you load them: scheduled jobs fetch it, store it, and pages
        show the stored value.
      </p>

      <h2>What we use</h2>
      <ul>
        {ROWS.map((r) => (
          <li key={r.what}>
            <strong>{r.what}</strong> — {r.source}. {r.latency}
          </li>
        ))}
      </ul>

      <h2>Live, delayed, daily</h2>
      <ul>
        <li>
          <strong>Live</strong>: shown only when a value is under 20 minutes old and the
          provider reports no delay.
        </li>
        <li>
          <strong>Delayed</strong>: older than that, or delayed by the provider. Not
          real-time.
        </li>
        <li>
          <strong>Daily</strong>: the latest daily observation (FX fixings, yields,
          oil).
        </li>
        <li>
          <strong>Peg</strong>: an official fixed exchange rate.
        </li>
        <li>
          <strong>—</strong>: no current value. We never show an old number as current.
        </li>
      </ul>

      <h2>What we do not have</h2>
      <ul>
        {GAPS.map((g) => (
          <li key={g}>{g}</li>
        ))}
      </ul>

      <p className="text-text-low text-[12px]">
        Times are shown in Doha time (AST, UTC+3). Prices follow your USD or QAR choice
        at the official peg; percentages, yields and exchange rates are never converted.
        See also the <Link href="/methodology">methodology</Link> and the{" "}
        <Link href="/disclaimer">disclaimer</Link>.
      </p>
    </Prose>
  );
}
