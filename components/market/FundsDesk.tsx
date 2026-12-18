import Link from "next/link";
import { Move, price } from "@/components/market/MarketBoard";
import { sessionLabel } from "@/lib/market/market-board";
import type {
  Derivatives,
  FundRow,
  FundTab,
  FundsDesk as Desk,
} from "@/lib/market/funds-read";

/**
 * Front page enhancement 7.1–7.2 (m3Funds): the ETF desk and the futures and
 * options strip. Server-rendered from stored data; tabs are radio buttons and
 * CSS (no script). Returns are price returns from stored closes (dividends
 * excluded). Information only: no trade ideas, strikes or signals.
 */

const DEMO_NOTE = "Demo data — not market data";

function Cell({ v }: { v: number | null }) {
  return v === null ? <span className="text-ink-3">—</span> : <Move v={v} />;
}

function Spark({ values, label }: { values: number[]; label: string }) {
  if (values.length < 2) return <span className="text-ink-3">—</span>;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values
    .map(
      (v, i) =>
        `${((i / (values.length - 1)) * 80).toFixed(1)},${(22 - ((v - min) / span) * 20).toFixed(1)}`,
    )
    .join(" ");
  const up = values.at(-1)! >= values[0]!;
  return (
    <svg
      viewBox="0 0 80 24"
      className="h-6 w-20"
      role="img"
      aria-label={`${label}: 30-day price line, ${up ? "up" : "down"}`}
    >
      <polyline
        points={pts}
        fill="none"
        stroke={up ? "var(--gain)" : "var(--loss)"}
        strokeWidth="1.5"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function FundsTable({ rows }: { rows: FundRow[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-[13px]">
        <thead>
          <tr className="text-ink-3 border-hairline border-b text-left text-[11px]">
            <th scope="col" className="py-2 pr-3 font-medium">
              Fund
            </th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">
              Price
            </th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">
              Day
            </th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">
              1 month
            </th>
            <th scope="col" className="py-2 pr-3 text-right font-medium">
              Year to date
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              30 days
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.symbol} className="border-hairline border-b last:border-0">
              <td className="py-2 pr-3">
                <Link
                  href={`/quote/${r.symbol}`}
                  className="text-ink font-mono font-semibold hover:underline"
                >
                  {r.symbol}
                </Link>
                <span className="text-ink-2 block text-[12px]">{r.holds}</span>
              </td>
              <td className="tnum text-ink py-2 pr-3 text-right font-mono">
                {price(r.close)}
              </td>
              <td className="py-2 pr-3 text-right whitespace-nowrap">
                <Cell v={r.dayPct} />
              </td>
              <td className="py-2 pr-3 text-right whitespace-nowrap">
                <Cell v={r.m1Pct} />
              </td>
              <td className="py-2 pr-3 text-right whitespace-nowrap">
                <Cell v={r.ytdPct} />
              </td>
              <td className="py-2 text-right whitespace-nowrap">
                <Spark values={r.spark} label={r.symbol} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function latestDate(tabs: FundTab[]): string | null {
  return (
    tabs
      .flatMap((t) => t.rows.map((r) => r.date))
      .sort()
      .at(-1) ?? null
  );
}

export function FundsFootnote({ tabs, demo }: { tabs: FundTab[]; demo: boolean }) {
  const date = latestDate(tabs);
  return (
    <p className="text-ink-3 mt-3 text-[11px]">
      {demo ? `${DEMO_NOTE} · ` : ""}
      {date ? `Close, ${sessionLabel(date)} · ` : ""}Price return, excludes dividends.
      Fund prices are the funds&rsquo; own, not index levels. Information only, not
      investment advice.{" "}
      <Link href="/data-sources" className="hover:text-ink underline">
        Sources and delays
      </Link>
    </p>
  );
}

export function DerivativesStrip({
  d,
  full = false,
}: {
  d: Derivatives;
  full?: boolean;
}) {
  if (d.vol.length === 0 && !d.cot) return null;
  return (
    <div className={full ? "space-y-8" : "border-hairline mt-6 border-t pt-5"}>
      {d.vol.length > 0 ? (
        <section aria-labelledby="m3-vol-h">
          <h3 id="m3-vol-h" className="text-ink text-[15px] font-bold">
            Expected volatility
          </h3>
          <p className="text-ink-2 mt-1 text-[13px]">
            How much the options market expects prices to swing over the next 30 days
            (or three months), as an annual percentage. Higher means more expected
            movement.
          </p>
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {d.vol.map((v) => (
              <li
                key={v.id}
                className="card p-3"
                title={`${v.source}, close ${sessionLabel(v.date)}`}
              >
                <span className="text-ink-2 block text-[12px]">{v.label}</span>
                <span className="tnum text-ink font-mono text-[18px] font-semibold">
                  {v.value.toFixed(2)}
                </span>
                <span className="text-ink-3 block text-[11px]">
                  Close, {sessionLabel(v.date)}
                </span>
              </li>
            ))}
          </ul>
          {d.term ? (
            <div className="mt-4">
              <p className="text-ink text-[13px] font-semibold">
                Short-term against three-month volatility: {d.term.ratio.toFixed(2)}
              </p>
              <svg
                viewBox="0 0 200 12"
                className="mt-1 h-3 w-full max-w-[420px]"
                role="img"
                aria-label={`VIX ${d.term.vix.toFixed(2)} against VIX3M ${d.term.vix3m.toFixed(2)}, ratio ${d.term.ratio.toFixed(2)}`}
              >
                <rect
                  x="0"
                  y="2"
                  width="200"
                  height="8"
                  rx="2"
                  fill="var(--surface-2)"
                />
                <rect
                  x="0"
                  y="2"
                  width={Math.min(200, (d.term.ratio / 1.5) * 200)}
                  height="8"
                  rx="2"
                  fill="var(--ink-3)"
                />
                <line
                  x1={(1 / 1.5) * 200}
                  x2={(1 / 1.5) * 200}
                  y1="0"
                  y2="12"
                  stroke="var(--ink)"
                />
              </svg>
              <p className="text-ink-3 mt-1 text-[12px]">
                The line marks 1.00. Above it, traders expect more turbulence in the
                next month than over three months — usually a sign of near-term stress.
                Close, {sessionLabel(d.term.date)}.
              </p>
            </div>
          ) : null}
        </section>
      ) : null}
      {d.cot && d.cot.rows.length > 0 ? (
        <section aria-labelledby="m3-cot-h" className={full ? "" : "mt-5"}>
          <h3 id="m3-cot-h" className="text-ink text-[15px] font-bold">
            Futures positioning
          </h3>
          <p className="text-ink-2 mt-1 text-[13px]">
            Net position of large speculators (long minus short contracts) in the
            CFTC&rsquo;s weekly Commitments of Traders report. It normally reflects
            positions as of Tuesday and is released on Friday; the date below is the one
            the CFTC states.
          </p>
          <table className="mt-3 w-full text-[13px]">
            <thead>
              <tr className="text-ink-3 border-hairline border-b text-left text-[11px]">
                <th scope="col" className="py-1.5 pr-3 font-medium">
                  Market
                </th>
                <th scope="col" className="py-1.5 pr-3 text-right font-medium">
                  Net contracts
                </th>
                <th scope="col" className="py-1.5 text-right font-medium">
                  Change on week
                </th>
              </tr>
            </thead>
            <tbody>
              {d.cot.rows.map((r) => (
                <tr
                  key={r.code}
                  className="border-hairline border-b last:border-0"
                  title={r.market}
                >
                  <td className="text-ink py-1.5 pr-3">{r.label}</td>
                  <td className="tnum text-ink py-1.5 pr-3 text-right font-mono">
                    {r.net > 0 ? "+" : r.net < 0 ? "−" : ""}
                    {Math.abs(r.net).toLocaleString("en-US")}
                  </td>
                  <td
                    className={`tnum py-1.5 text-right font-mono ${r.netChange > 0 ? "dir-gain" : r.netChange < 0 ? "dir-loss" : "text-ink-3"}`}
                  >
                    <span aria-hidden>
                      {r.netChange > 0 ? "▲ " : r.netChange < 0 ? "▼ " : ""}
                    </span>
                    {r.netChange > 0 ? "+" : r.netChange < 0 ? "−" : ""}
                    {Math.abs(r.netChange).toLocaleString("en-US")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-ink-3 mt-2 text-[11px]">
            Positions as of {sessionLabel(d.cot.rows[0]!.reportDate)}. Source: CFTC.
            Option chains and put/call ratios need a licensed source and are not shown.
          </p>
        </section>
      ) : null}
    </div>
  );
}

/** The homepage block: tabs of funds, then the futures and options strip. */
export function FundsDeskBlock({ desk, d }: { desk: Desk; d: Derivatives }) {
  if (desk.tabs.length === 0 && d.vol.length === 0 && !d.cot) return null;
  return (
    <section
      aria-labelledby="m3-funds-h"
      className="border-hairline mb-10 border-t pt-8"
    >
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="m3-funds-h" className="t-h3 font-editorial text-ink">
          Funds and ETFs
        </h2>
        <span className="flex gap-4 text-[12px]">
          <Link href="/markets/etfs" className="text-brand">
            All funds <span aria-hidden>→</span>
          </Link>
          <Link href="/markets/derivatives" className="text-brand">
            Futures and options <span aria-hidden>→</span>
          </Link>
        </span>
      </div>
      {desk.tabs.length > 0 ? (
        <div className="m3-tabs">
          <fieldset className="flex flex-wrap gap-1">
            <legend className="sr-only">Fund group</legend>
            {desk.tabs.map((t, i) => (
              <label key={t.id} className="m3-range-btn">
                <input
                  type="radio"
                  name="m3-funds-tab"
                  value={t.id}
                  defaultChecked={i === 0}
                  className="sr-only"
                />
                <span>{t.label}</span>
              </label>
            ))}
          </fieldset>
          {desk.tabs.map((t, i) => (
            <div
              key={t.id}
              data-tab={t.id}
              data-default={i === 0 ? "1" : undefined}
              className="mt-3"
            >
              <FundsTable rows={t.rows} />
            </div>
          ))}
          <FundsFootnote tabs={desk.tabs} demo={desk.demo} />
        </div>
      ) : null}
      <DerivativesStrip d={d} />
    </section>
  );
}
