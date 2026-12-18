import type { NowItem } from "@/content/markets-now";
import { GCC_PEGS } from "@/content/gcc-pegs";
import { QAR_PER_USD, pegReviewedOn } from "@/lib/currency/peg";
import { exchangeTz, sessionTimes } from "@/lib/format/session";
import { marketState } from "@/lib/market-state";
import { latencyOf, venueOf, type NowInputs } from "@/lib/market/markets-now";
import { sourceLabel, type StampOptions } from "@/lib/market/provenance";

/**
 * Mizaan 2.0 Workstream 3 (master prompt §6.1): ONE shape for a market value,
 * whatever it comes from (a stored quote, a FRED series, an ECB fixing, an
 * official peg or a licensed Gulf index). Numbers stay numbers here; the
 * display layer formats them. PURE given its inputs.
 */
export type QuoteState = "live" | "delayed" | "prior_close" | "eod" | "fixing" | "peg";

export interface M2Quote {
  symbol: string;
  name: string;
  /** Null when nothing current is stored (the caller shows an empty state). */
  value: number | null;
  change: number | null;
  changePct: number | null;
  /** "USD" for prices; "%", "bp", "index" or a currency pair for the rest. */
  currency: string;
  /** Provider id or human label as stored ("finnhub", "FRED (EIA)", …). */
  provider: string | null;
  /** ISO time, or YYYY-MM-DD for a daily observation. */
  asOfUtc: string | null;
  /** IANA zone of the market the value comes from; null for a peg. */
  exchangeTz: string | null;
  state: QuoteState | null;
  delayMinutes: number;
  /** The fund whose price stands in for this market (an ETF proxy). */
  proxyOf?: string;
  demo: boolean;
}

/** Reader-facing word for each state. */
export const STATE_LABEL: Record<QuoteState, string> = {
  live: "Live",
  delayed: "Delayed",
  prior_close: "Prior close",
  eod: "Close",
  fixing: "Daily fixing",
  peg: "Official peg",
};

const FRED_TZ = "America/New_York";
const ECB_TZ = "Europe/Berlin";

function blank(item: NowItem, currency: string): M2Quote {
  return {
    symbol: item.key,
    name: item.label,
    value: null,
    change: null,
    changePct: null,
    currency,
    provider: null,
    asOfUtc: null,
    exchangeTz: null,
    state: null,
    delayMinutes: 0,
    ...(item.proxy ? { proxyOf: item.proxy } : {}),
    demo: false,
  };
}

/**
 * PURE: the state of a listed price. Trading now → live or delayed (or the
 * prior close when no trade has printed today); otherwise the prior close.
 */
export function listedState(
  venue: string,
  asOf: string | null,
  delayMinutes: number | null,
  eod: boolean,
  now: number,
): QuoteState {
  const at = new Date(now);
  const st = marketState(venue, at);
  const lat = (): QuoteState =>
    latencyOf(asOf, delayMinutes, now) === "live" ? "live" : "delayed";
  if (venue === "CRYPTO") return lat();
  if (st.state !== "open" && st.state !== "lunch-break") return "prior_close";
  const times = sessionTimes(st.exchange, at);
  const t = asOf ? Date.parse(asOf) : NaN;
  if (times && Number.isFinite(t) && t < times.open.getTime()) return "prior_close";
  if (eod) return "prior_close";
  return lat();
}

/** PURE: one Markets Now item as an M2Quote. */
export function quoteOf(item: NowItem, inputs: NowInputs, now: number): M2Quote {
  const s = item.source;
  switch (s.kind) {
    case "quote": {
      const p = inputs.quotes.get(s.symbol);
      const q = p?.value;
      const out = blank(item, "USD");
      if (!p || !q || p.status === "unavailable") return out;
      if (s.provider && !p.demo && p.source !== s.provider) return out;
      const venue = venueOf(item) ?? "NYSE";
      return {
        ...out,
        value: q.priceUsd,
        change: Number.isFinite(q.change) ? q.change : null,
        changePct: Number.isFinite(q.changePct) ? q.changePct : null,
        provider: p.source,
        asOfUtc: p.asOf,
        exchangeTz: venue === "CRYPTO" ? "UTC" : exchangeTz(venue),
        state: listedState(venue, p.asOf, p.delayMinutes, p.status === "eod", now),
        delayMinutes: p.delayMinutes ?? 0,
        demo: p.demo,
      };
    }
    case "series": {
      const unit = { usd: "USD", pct: "%", level: "index", bp: "bp" }[s.unit];
      const ser = inputs.series.get(s.id);
      const last = ser?.observations.at(-1);
      const out = blank(item, unit);
      if (!ser || !last) return out;
      const prev = ser.observations.at(-2);
      const diff = prev ? last.value - prev.value : null;
      return {
        ...out,
        value: last.value,
        change: diff,
        changePct: prev && prev.value !== 0 ? (diff! / prev.value) * 100 : null,
        provider: ser.source,
        asOfUtc: last.date,
        exchangeTz: FRED_TZ,
        state: "eod",
        demo: ser.demo,
      };
    }
    case "fx": {
      const r = inputs.fx.find((x) => x.symbol === s.symbol);
      const out = blank(item, s.symbol);
      if (!r) return out;
      return {
        ...out,
        value: r.value,
        changePct: r.changePct,
        provider: r.source,
        asOfUtc: r.asOf,
        exchangeTz: ECB_TZ,
        state: r.cadence === "pegged" ? "peg" : "fixing",
        demo: Boolean(r.demo),
      };
    }
    case "peg": {
      const peg = GCC_PEGS.find((p) => p.code === s.code);
      const perUsd = s.code === "QAR" ? QAR_PER_USD : (peg?.perUsd ?? null);
      return {
        ...blank(item, `USD${s.code}`),
        value: perUsd,
        provider: peg?.authority ?? null,
        asOfUtc: pegReviewedOn,
        state: "peg",
      };
    }
    case "gccIndex": {
      const lvl = inputs.gcc.find((g) => g.symbol === s.symbol);
      const out = blank(item, "index");
      if (!lvl) return out;
      return {
        ...out,
        value: lvl.level,
        change: lvl.change,
        changePct: lvl.changePct,
        provider: lvl.stamp.source,
        asOfUtc: lvl.stamp.asOf,
        exchangeTz: "Asia/Qatar",
        state: "eod",
        delayMinutes: lvl.stamp.delayMinutes ?? 0,
        demo: Boolean(lvl.stamp.demo),
      };
    }
    case "gap":
      return blank(item, "");
  }
}

const SHORT_DATE = (tz: string | null) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: tz ?? "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const SHORT_TIME = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Qatar",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/**
 * PURE: the compact provenance line for a strip or chip — state, provider and
 * time, always with the year: "Prior close · Finnhub · 9 Dec 2026",
 * "Delayed 15 min · Finnhub · 10 Dec 2026, 18:42 Doha",
 * "Official peg · Qatar Central Bank". Null when there is no value.
 */
export function quoteStamp(q: M2Quote, opts: StampOptions = {}): string | null {
  if (q.value === null || !q.state) return null;
  if (q.demo) return "Demo data — not market data";
  const parts: string[] = [
    q.state === "delayed" && q.delayMinutes > 0
      ? `Delayed ${q.delayMinutes} min`
      : STATE_LABEL[q.state],
  ];
  if (q.provider && opts.provider !== false) parts.push(sourceLabel(q.provider));
  if (q.state !== "peg" && q.asOfUtc) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(q.asOfUtc)) {
      parts.push(SHORT_DATE("UTC").format(new Date(`${q.asOfUtc}T12:00:00Z`)));
    } else {
      const d = new Date(q.asOfUtc);
      if (Number.isFinite(d.getTime())) {
        // A close is dated in its own market (a 16:00 New York close is
        // already the next day in Doha); an intraday price in Doha time.
        parts.push(
          q.state === "live" || q.state === "delayed"
            ? `${SHORT_DATE("Asia/Qatar").format(d)}, ${SHORT_TIME.format(d)} Doha`
            : SHORT_DATE(q.exchangeTz).format(d),
        );
      }
    }
  }
  return parts.join(" · ");
}
