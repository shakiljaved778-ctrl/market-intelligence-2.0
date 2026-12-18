import Link from "next/link";
import { MarketsNowTabs } from "@/components/market/MarketsNowTabs";
import { marketsNowTabs } from "@/content/markets-now-m2";
import { QAR_PER_USD, type DisplayCurrency } from "@/lib/currency/peg";
import { buildMarketsNow, lastUpdated } from "@/lib/market/markets-now";
import { readMarketsNowInputs } from "@/lib/market/markets-now-read";
import { flag } from "@/lib/flags";
import { cleanTabs } from "@/lib/market/clean-stamps";

const DOHA_TIME = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Qatar",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/**
 * Homepage "Markets Now" panel (global repositioning §4.2). Reads only stored
 * values from the existing sources (no vendor call on render); rows the
 * sources cannot supply show "—" with the reason.
 */
export async function MarketsNow({ currency }: { currency: DisplayCurrency }) {
  const now = Date.now();
  const trust = flag("trustV3");
  const built = buildMarketsNow(
    marketsNowTabs(),
    await readMarketsNowInputs(),
    currency,
    now,
    {
      trust,
    },
  );
  // Front page enhancement E1 (m3Brand): no provider names on the rows.
  const clean = flag("m3Brand");
  const tabs = clean ? cleanTabs(built) : built;
  const updated = lastUpdated(tabs);
  return (
    <section aria-labelledby="markets-now-heading" className="mb-10">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="markets-now-heading" className="t-h3 font-editorial text-ink">
          Markets now
        </h2>
        <p className="text-ink-3 text-[12px]">
          {updated ? (
            <>
              Last updated{" "}
              <time dateTime={updated} data-volatile>
                {DOHA_TIME.format(new Date(updated))}
              </time>{" "}
              Doha time ·{" "}
            </>
          ) : null}
          {clean ? (
            <>
              <Link
                href="/data-sources"
                className="hover:text-ink underline-offset-2 hover:underline"
              >
                Sources and delays
              </Link>
              {" · "}
            </>
          ) : null}
          <Link href="/markets" className="text-brand">
            All markets <span aria-hidden>→</span>
          </Link>
        </p>
      </div>
      <MarketsNowTabs tabs={tabs} />
      {currency === "QAR" && flag("m2Ws3") ? (
        <p className="text-ink-3 mt-2 text-[11px]">
          QAR at {QAR_PER_USD} peg: US-dollar prices are shown in Qatari riyals at the
          official peg. Yields, spreads, index levels and exchange rates are not
          converted.
        </p>
      ) : null}
      {trust ? (
        <p className="text-ink-4 mt-2 text-[11px]">
          Rows marked &ldquo;ETF proxy&rdquo; show the price of a US-listed fund that
          tracks the market, not the index level, so their label follows the US
          market&rsquo;s hours. The market line on each tab is that exchange&rsquo;s own
          state. &ldquo;Daily&rdquo; values are the latest daily observation.
          &ldquo;—&rdquo; means Mizaan&rsquo;s current sources do not supply that
          instrument.
        </p>
      ) : (
        <p className="text-ink-4 mt-2 text-[11px]">
          Index rows marked &ldquo;via&rdquo; show the price of a fund that tracks the
          market, not the index level. &ldquo;Delayed&rdquo; values are not real-time;
          &ldquo;Daily&rdquo; values are the latest daily observation. &ldquo;—&rdquo;
          means Mizaan&rsquo;s current sources do not supply that instrument.
        </p>
      )}
    </section>
  );
}
