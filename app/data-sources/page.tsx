import { flag } from "@/lib/flags";
import Link from "next/link";
import { Prose } from "@/components/layout/Prose";
import { pageMeta } from "@/lib/seo";
import { SP500_AS_OF } from "@/content/us-large-caps";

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
  flag("m2Ws1")
    ? "Gulf index levels (QE Index, TASI, ADX, DFM, Boursa Kuwait, MSX 30, Bahrain All Share) and Gulf share prices: coming soon, once a licensed exchange feed is in place."
    : "Gulf index levels (QE Index, TASI, ADX, DFM, Boursa Kuwait, MSX 30, Bahrain All Share) and Gulf share prices: these need a licensed exchange feed, which Mizaan does not have yet.",
  'True index levels for the S&P 500, Dow, Nasdaq, FTSE, DAX, Nikkei, Hang Seng and others: we show the price of a fund that tracks each market, labelled "via" the fund, never as the index level.',
  "VIX, Nasdaq Composite, Shanghai Composite, CAC 40, Euro Stoxx 50, KOSPI, silver and copper.",
  "An economic calendar (data releases and central-bank meetings) and GCC IPO dates.",
];

/** Data sources and latency (global repositioning §8.1). */
export default function DataSourcesPage() {
  return (
    <Prose eyebrow="trust" title="Data sources and latency">
      {flag("m3Brand") ? (
        // Front page enhancement E1: the homepage ticker and market blocks show
        // the time, not the provider, so this page is where sources are named.
        <p>
          Every figure on Mizaan shows the time it refers to, and any delay. This page
          names the source behind each kind of figure; quote, data and article pages
          also name it beside each value, and the homepage shows it when you hover or
          focus a price. Pages never fetch data while you load them: scheduled jobs
          fetch it, store it, and pages show the stored value.
        </p>
      ) : (
        <p>
          Every figure on Mizaan names its source and the time it refers to. Pages never
          fetch data while you load them: scheduled jobs fetch it, store it, and pages
          show the stored value.
        </p>
      )}

      <h2>What we use</h2>
      <ul>
        {ROWS.map((r) => (
          <li key={r.what}>
            <strong>{r.what}</strong> — {r.source}. {r.latency}
          </li>
        ))}
      </ul>

      <h2>Wall Street news</h2>
      <p>
        The Wall Street block on the homepage is chosen by fixed rules, not by AI:
        Federal Reserve releases and speeches, US fiscal-policy reports, IPO filings,
        deals, earnings and news of the largest US companies, and stories about the
        shares that moved most, in order of our importance score. Its company sources:
      </p>
      <ul>
        <li>
          <strong>Company filings</strong> — current reports (Form 8-K) from S&amp;P 500
          companies, from the U.S. SEC&apos;s EDGAR system, usually within the hour. We
          report results, acquisitions, material agreements, director and officer
          changes, impairments and similar items, each with a factual headline and a
          link to the filing.
        </li>
        <li>
          <strong>IPOs</strong> — registration statements (Forms S-1 and F-1) and final
          prospectuses (Form 424B4, filed once an offering has priced), from EDGAR.
        </li>
        <li>
          <strong>Fiscal policy</strong> — Congressional Budget Office publications
          (routine cost estimates for individual bills are left out).
        </li>
        <li>
          <strong>The list of S&amp;P 500 companies</strong> (tickers and SEC numbers,
          current to {SP500_AS_OF}) is from the{" "}
          <a href="https://github.com/datasets/s-and-p-500-companies">
            S&amp;P 500 companies dataset
          </a>
          , based on Wikipedia&apos;s list, shared under{" "}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.
          S&amp;P 500 is a trademark of S&amp;P Dow Jones Indices; Mizaan is not
          affiliated with it.
        </li>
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
