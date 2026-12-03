import Link from "next/link";
import { ChangePill } from "@/components/market/ChangePill";
import { PriceStamp } from "@/components/market/Provenance";
import { storyAgeLabel } from "@/lib/curation/freshness";
import type { MarketRow } from "@/lib/market/read";
import type { WireCluster } from "@/lib/news/read";
import { KIND_LABELS, moversRule, type WallStreetPick } from "@/lib/news/wall-street";
import { INSTRUMENTS } from "@/content/instruments";
import { isLargeCapTicker } from "@/content/us-large-caps";
import { flag } from "@/lib/flags";
import { cardByline } from "@/components/news/StoryCard";

/** S&P 500 members Mizaan prices: the movers universe. */
const TRACKED_LARGE_CAPS = INSTRUMENTS.filter(
  (i) => i.assetClass === "equity" && isLargeCapTicker(i.symbol),
).length;

/**
 * The Wall Street block (owner request, 2026-12-01): the biggest US market
 * stories in importance order, each labelled with its kind (Fed, earnings,
 * IPO…). Selection is lib/news/wall-street.ts; this only renders it.
 */
export function WallStreetList({ picks }: { picks: WallStreetPick[] }) {
  if (picks.length === 0) {
    return (
      <p className="text-ink-3 text-[13px]">
        No US market stories in the last 24 hours. This list fills as the Federal
        Reserve, the SEC and our other sources publish.
      </p>
    );
  }
  return (
    <ol className="border-hairline divide-hairline divide-y border-t">
      {picks.map(({ cluster: c, kind }) => (
        <li key={c.slug} className="py-3">
          <p className="t-micro text-ink-3 mb-1">{KIND_LABELS[kind]}</p>
          <Link
            href={`/news/${c.slug}`}
            className="text-ink hover:text-brand line-clamp-3 text-[15px] leading-snug font-semibold"
          >
            {c.title}
          </Link>
          <p className="text-ink-3 mt-1 text-[11px]">
            {flag("trustV3") ? (
              <>{cardByline(c)}</>
            ) : (
              <span className="text-signal-strong tnum">
                {c.sourceCount} {c.sourceCount === 1 ? "source" : "sources"}
              </span>
            )}{" "}
            · {storyAgeLabel(c.section, c.eventTime)}
          </p>
        </li>
      ))}
    </ol>
  );
}

/**
 * The S&P 500 shares that moved most (stored quotes only, each with its own
 * source and time), each linked to the latest story about it — or to its
 * quote page when there is none. Absent when no current quote is stored.
 */
export function WallStreetMovers({
  rows,
  stories,
}: {
  rows: MarketRow[];
  stories: Map<string, WireCluster>;
}) {
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="ws-movers-heading" className="mb-10">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="ws-movers-heading" className="t-h3 font-editorial text-ink">
          Biggest movers on Wall Street
        </h2>
        <Link href="/markets" className="text-brand text-[12px] whitespace-nowrap">
          Markets <span aria-hidden>→</span>
        </Link>
      </div>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((r) => {
          const story = stories.get(r.symbol);
          return (
            <li key={r.symbol} className="list-card px-4 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <Link href={`/quote/${r.symbol}`} className="hover:text-brand min-w-0">
                  <span className="tnum text-text-hi text-[13px]">{r.symbol}</span>{" "}
                  <span className="text-text-low truncate text-[12px]">{r.name}</span>
                </Link>
                <ChangePill pct={r.changePct} className="shrink-0 text-[12px]" />
              </div>
              <PriceStamp stamp={r.priced} className="mt-0.5 block" />
              {story ? (
                <Link
                  href={`/news/${story.slug}`}
                  className="text-ink-2 hover:text-brand mt-2 line-clamp-2 block text-[13px] leading-snug"
                >
                  {story.title}
                </Link>
              ) : null}
            </li>
          );
        })}
      </ul>
      {flag("trustV3") ? (
        <p className="text-ink-4 mt-3 text-[11px]">{moversRule(TRACKED_LARGE_CAPS)}</p>
      ) : (
        <p className="text-ink-4 mt-3 text-[11px]">
          Largest moves among the S&amp;P 500 shares Mizaan tracks, from stored quotes
          with their source and time. Not investment advice.
        </p>
      )}
    </section>
  );
}
