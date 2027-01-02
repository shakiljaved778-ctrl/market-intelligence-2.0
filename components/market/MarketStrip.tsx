import Link from "next/link";
import { ChangePill } from "@/components/market/ChangePill";
import { QAR_PER_USD, type DisplayCurrency } from "@/lib/currency/peg";
import { buildRow } from "@/lib/market/markets-now";
import { itemsByKey, readMarketsNowInputs } from "@/lib/market/markets-now-read";
import { quoteOf, quoteStamp } from "@/lib/market/quote-shape";
import { lastCloseDay } from "@/lib/format/session";
import { rowItemOfQuote, rowStamp } from "@/lib/market/row-stamp";
import { SPONSORS } from "@/content/sponsors";
import { flag } from "@/lib/flags";
import { STRIP_KEYS } from "@/content/market-strip";

/**
 * Mizaan 2.0 market strip (master prompt §6.7, NEXT_PUBLIC_FLAG_M2_WS3): the
 * same thirteen markets on every page, in a fixed order, read from stored
 * values only. A static row that scrolls sideways on a phone (no marquee), so
 * every figure can be read and compared. Each value carries its state,
 * provider and date (§6.1); a fund is named as the market it tracks with
 * "via <fund>", a country fund by its country. A market with no current
 * stored value is left out (never a placeholder number); with none at all the
 * strip does not render.
 */

export async function MarketStrip({ currency }: { currency: DisplayCurrency }) {
  const items = itemsByKey([...STRIP_KEYS]);
  const inputs = await readMarketsNowInputs(items);
  const now = Date.now();
  // Front page enhancement E1 (m3Brand): no provider name in the strip. The
  // row states its session once ("Close, 17 Dec"); a value from another day
  // carries its own date; the full stamp stays in the tooltip and for screen
  // readers, and "Sources and delays" links to /data-sources.
  const clean = flag("m3Brand");
  const cells = items.map((item) => {
    const q = quoteOf(item, inputs, now);
    return {
      item,
      q,
      row: buildRow(item, inputs, currency, now),
      stamp: quoteStamp(q),
    };
  });
  const shown = cells.filter((c) => c.row.value !== null);
  if (shown.length === 0) return null;
  const rowLine = clean
    ? rowStamp(
        shown.map((c) => rowItemOfQuote(c.item.key, c.q)),
        // Upgrade brief A5 (`frontPageGate`): "Closed, 31 Dec" while the US
        // market is shut, not "Live, 1 Jan".
        flag("frontPageGate")
          ? { closedSince: lastCloseDay("NYSE", new Date(now)) }
          : {},
      )
    : null;
  return (
    <div className="border-hairline bg-surface/80 border-b backdrop-blur">
      <nav
        aria-label="Market strip: latest stored prices"
        className="flex overflow-x-auto [scrollbar-width:none]"
      >
        {currency === "QAR" ? (
          // First, so a phone sees it without scrolling (§6.8).
          <span className="text-ink-3 border-hairline flex shrink-0 items-center border-r px-3 text-[10px]">
            QAR at {QAR_PER_USD} peg
          </span>
        ) : null}
        {rowLine?.row ? (
          <span className="text-ink-3 border-hairline flex shrink-0 items-center border-r px-3 text-[10px] whitespace-nowrap">
            {rowLine.row}
          </span>
        ) : null}
        {shown.map(({ item, row, stamp }) =>
          clean ? (
            <Link
              key={item.key}
              href="/markets"
              // relative: keeps the screen-reader stamp inside the scrolling row.
              className="border-hairline relative flex shrink-0 items-center border-r px-3 py-2"
              title={stamp ?? undefined}
            >
              <span className="flex items-baseline gap-2">
                <span className="text-ink-2 text-[11px] font-semibold">
                  {item.label}
                </span>
                {item.proxy ? (
                  <span className="text-ink-3 font-mono text-[10px]">{item.proxy}</span>
                ) : null}
                <span className="tnum text-ink text-[12px]">{row.value}</span>
                <ChangePill pct={row.changePct} className="text-[11px]" />
                {rowLine?.notes.get(item.key) ? (
                  <span className="text-ink-3 text-[10px]">
                    {rowLine.notes.get(item.key)}
                  </span>
                ) : null}
              </span>
              {stamp ? <span className="sr-only">{`, ${stamp}`}</span> : null}
            </Link>
          ) : (
            <Link
              key={item.key}
              href="/markets"
              className="border-hairline flex shrink-0 flex-col justify-center border-r px-3 py-1.5"
              title={stamp ?? undefined}
            >
              <span className="flex items-baseline gap-2">
                <span className="text-ink-2 text-[11px] font-medium">
                  {item.label}
                  {item.proxy ? (
                    <span className="text-ink-3 font-normal"> via {item.proxy}</span>
                  ) : null}
                </span>
                <span className="tnum text-ink text-[12px]">{row.value}</span>
                <ChangePill pct={row.changePct} className="text-[11px]" />
              </span>
              {stamp ? <span className="text-ink-3 text-[10px]">{stamp}</span> : null}
            </Link>
          ),
        )}
        {clean ? (
          <Link
            href="/data-sources"
            className="text-ink-3 hover:text-ink flex shrink-0 items-center px-3 text-[10px] whitespace-nowrap underline-offset-2 hover:underline"
          >
            Sources and delays
          </Link>
        ) : null}
      </nav>
      {/* Mizaan 2.0 (§10.6): "Markets presented by" — only with a signed sponsor. */}
      {flag("m2Ws7") && SPONSORS.marketStrip ? (
        <p className="text-ink-3 px-3 pb-1 text-[10px]">
          Markets presented by{" "}
          <a
            href={SPONSORS.marketStrip.url}
            rel="sponsored noopener"
            className="underline"
          >
            {SPONSORS.marketStrip.name}
          </a>{" "}
          · Sponsored
        </p>
      ) : null}
    </div>
  );
}
