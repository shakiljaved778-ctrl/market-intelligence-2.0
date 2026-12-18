import Link from "next/link";
import { Move, price } from "@/components/market/MarketBoard";
import { sessionLabel, signedPct } from "@/lib/market/market-board";
import type { ShariaData } from "@/lib/market/sharia-read";
import type { WireCluster } from "@/lib/news/read";
import { storyAgeLabel } from "@/lib/curation/freshness";
import { shariaLensFor } from "@/content/sharia-lens";

/**
 * Front page enhancement 8 (m3Sharia): Sharia-compliant finance. Funds as
 * their issuers describe them (linked, dated), Islamic finance news, the
 * SPUS against SPY comparison, and the permanent information-only line.
 * Mizaan gives no verdict of its own and screens no company here.
 */

export const SHARIA_DISCLAIMER =
  "Information only. Not a fatwa, a certification or investment advice.";

function Compare({ c }: { c: NonNullable<ShariaData["compare"]> }) {
  const W = 600;
  const H = 160;
  const all = [...c.spus.points, ...c.spy.points].map((p) => p.v);
  const min = Math.min(...all);
  const max = Math.max(...all);
  const span = max - min || 1;
  const line = (pts: { v: number }[]) => {
    const step = Math.max(1, Math.ceil(pts.length / 130));
    const drawn = pts.filter((_, i) => i % step === 0 || i === pts.length - 1);
    return drawn
      .map(
        (p, i) =>
          `${((i / (drawn.length - 1)) * W).toFixed(1)},${(H - ((p.v - min) / span) * H).toFixed(1)}`,
      )
      .join(" ");
  };
  const a = c.spus.points.at(-1)!.v;
  const b = c.spy.points.at(-1)!.v;
  const finding = `Over the year to ${sessionLabel(c.to)}, SPUS ${a >= 100 ? "rose" : "fell"} ${signedPct(a - 100).replace(/^[+−]/, "")} and SPY ${b >= 100 ? "rose" : "fell"} ${signedPct(b - 100).replace(/^[+−]/, "")} (both from 100, price return).`;
  return (
    <figure className="m-0">
      <figcaption className="text-ink text-[14px] font-semibold">
        SPUS against SPY over one year, both from 100
      </figcaption>
      <p className="text-ink-2 mt-1 text-[13px]">{finding}</p>
      <div className="text-ink-3 mt-2 flex justify-between text-[11px]">
        <span className="tnum font-mono">{max.toFixed(1)}</span>
        <span className="flex gap-4">
          <span>
            <span aria-hidden className="text-ink">
              ━
            </span>{" "}
            SPUS {a.toFixed(1)}
          </span>
          <span>
            <span aria-hidden>┅</span> SPY {b.toFixed(1)}
          </span>
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="block h-[130px] w-full"
        role="img"
        aria-label={finding}
      >
        <title>{finding}</title>
        <polyline
          points={line(c.spy.points)}
          fill="none"
          stroke="var(--ink-3)"
          strokeWidth="2"
          strokeDasharray="5 4"
          vectorEffect="non-scaling-stroke"
        />
        <polyline
          points={line(c.spus.points)}
          fill="none"
          stroke="var(--ink)"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="text-ink-3 flex justify-between text-[11px]">
        <span className="tnum font-mono">{min.toFixed(1)}</span>
        <span>
          {sessionLabel(c.from)} – {sessionLabel(c.to)}
        </span>
      </div>
    </figure>
  );
}

export function ShariaBlock({ data, news }: { data: ShariaData; news: WireCluster[] }) {
  if (data.rows.length === 0 && news.length === 0 && !data.compare) return null;
  const date = data.rows
    .map((r) => r.date)
    .sort()
    .at(-1);
  return (
    <section
      aria-labelledby="m3-sharia-h"
      className="border-hairline mb-10 border-t pt-8"
    >
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="m3-sharia-h" className="t-h3 font-editorial text-ink">
          Sharia-compliant finance
        </h2>
        <Link href="/markets/etfs" className="text-brand text-[12px]">
          All funds <span aria-hidden>→</span>
        </Link>
      </div>
      <p className="text-ink-2 mb-4 text-[13px] font-semibold">{SHARIA_DISCLAIMER}</p>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {data.rows.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-[13px]">
                <caption className="text-ink-3 mb-2 text-left text-[12px]">
                  Described as Sharia-compliant by its issuer
                </caption>
                <thead>
                  <tr className="text-ink-3 border-hairline border-b text-left text-[11px]">
                    <th scope="col" className="py-2 pr-3 font-medium">
                      Fund
                    </th>
                    <th scope="col" className="py-2 pr-3 font-medium">
                      Index and standard (issuer&rsquo;s words)
                    </th>
                    <th scope="col" className="py-2 pr-3 text-right font-medium">
                      Price
                    </th>
                    <th scope="col" className="py-2 pr-3 text-right font-medium">
                      Day
                    </th>
                    <th scope="col" className="py-2 text-right font-medium">
                      Year to date
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((r) => (
                    <tr
                      key={r.symbol}
                      className="border-hairline border-b align-top last:border-0"
                    >
                      <td className="py-2 pr-3">
                        <Link
                          href={`/quote/${r.symbol}`}
                          className="text-ink font-mono font-semibold hover:underline"
                        >
                          {r.symbol}
                        </Link>
                        <span className="text-ink-2 block text-[12px]">
                          {r.fund.assetType}
                        </span>
                      </td>
                      <td className="text-ink-2 py-2 pr-3 text-[12px]">
                        {r.fund.index}. {r.fund.issuerSays}.{" "}
                        <a
                          href={r.fund.issuerUrl}
                          rel="noopener"
                          className="text-ink-3 underline"
                        >
                          Issuer page
                        </a>
                        <span className="text-ink-3">
                          {" "}
                          (checked {sessionLabel(r.fund.checkedOn)})
                        </span>
                      </td>
                      <td className="tnum text-ink py-2 pr-3 text-right font-mono">
                        {price(r.close)}
                      </td>
                      <td className="py-2 pr-3 text-right whitespace-nowrap">
                        {r.dayPct === null ? "—" : <Move v={r.dayPct} />}
                      </td>
                      <td className="py-2 text-right whitespace-nowrap">
                        {r.ytdPct === null ? "—" : <Move v={r.ytdPct} />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-ink-3 mt-2 text-[11px]">
                {data.demo ? "Demo data — not market data · " : ""}
                {date ? `Close, ${sessionLabel(date)} · ` : ""}Price return, excludes
                dividends. Fees and each fund&rsquo;s Sharia supervisory board are on
                the issuer&rsquo;s page.
              </p>
            </div>
          ) : null}
          {data.compare ? (
            <div className="mt-6">
              <Compare c={data.compare} />
            </div>
          ) : null}
        </div>
        {news.length > 0 ? (
          <div className="lg:col-span-5">
            <h3 className="text-ink text-[15px] font-bold">Islamic finance news</h3>
            <ul className="divide-hairline mt-2 divide-y">
              {news.map((c) => {
                const lens = shariaLensFor(c.sourceTitle ?? c.title);
                return (
                  <li key={c.slug} className="py-2.5">
                    <Link
                      href={`/news/${c.slug}`}
                      className="text-ink hover:text-brand text-[14px] leading-snug font-semibold"
                    >
                      {c.title}
                    </Link>
                    <p className="text-ink-3 mt-1 text-[11px]">
                      {c.sourceCount} {c.sourceCount === 1 ? "source" : "sources"} ·{" "}
                      {storyAgeLabel(c.section, c.eventTime)}
                    </p>
                    {lens ? (
                      <p className="text-ink-2 mt-1 text-[12px]">
                        <span className="text-ink font-semibold">Sharia lens: </span>
                        {lens.text}
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}
