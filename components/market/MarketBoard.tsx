import Link from "next/link";
import {
  BOARD_RANGES,
  DEFAULT_RANGE,
  sessionLabel,
  signedPct,
  summarise,
  type BarSet,
  type BoardRange,
  type MarketWrap as Wrap,
  type RangeSummary,
} from "@/lib/market/market-board";
import type { BoardPanel, MarketBoardData } from "@/lib/market/market-board-read";

/**
 * Front page enhancement, Phase 2 (m3Charts): the homepage market board, the
 * sector and world bars, and the Market wrap card. Server-rendered SVG from
 * stored daily closes; the range switch is plain radio buttons and CSS (no
 * script). Colour is only for direction (--gain/--loss, which the
 * colour-blind setting swaps) and always comes with ▲/▼ and a sign. Fund
 * prices are not index levels: every panel says "via" its fund.
 */

const DEMO_NOTE = "Demo data — not market data";

function Arrow({ v }: { v: number }) {
  if (v > 0) return <span aria-hidden>▲</span>;
  if (v < 0) return <span aria-hidden>▼</span>;
  return null;
}

export function Move({ v, className = "" }: { v: number; className?: string }) {
  return (
    <span
      className={`tnum font-mono ${v > 0 ? "dir-gain" : v < 0 ? "dir-loss" : "text-ink-3"} ${className}`}
    >
      <Arrow v={v} /> {signedPct(v)}
    </span>
  );
}

export const price = (v: number) =>
  v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** One range of one fund as a line, with its axis range labelled. */
function Line({ s, label }: { s: RangeSummary; label: string }) {
  const W = 600;
  const H = 160;
  const span = s.max - s.min || 1;
  // At most ~130 points per line (page weight); the last close is always kept.
  const step = Math.max(1, Math.ceil(s.points.length / 130));
  const drawn = s.points.filter((_, i) => i % step === 0 || i === s.points.length - 1);
  const pts = drawn
    .map((p, i) => {
      const x = (i / (drawn.length - 1)) * W;
      const y = H - ((p.c - s.min) / span) * H;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
  const finding = `${label} ${s.changePct >= 0 ? "up" : "down"} ${signedPct(s.changePct).replace(/^[+−]/, "")} over ${rangeName(s.range)}, to ${price(s.last.c)} on ${sessionLabel(s.last.date)}; range ${price(s.min)} to ${price(s.max)}.`;
  return (
    <figure className="m-0">
      <div className="text-ink-3 flex items-baseline justify-between text-[11px]">
        <span className="tnum font-mono">{price(s.max)}</span>
        <Move v={s.changePct} className="text-[12px]" />
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="block h-[120px] w-full"
        role="img"
        aria-label={finding}
      >
        <title>{finding}</title>
        <line
          x1="0"
          x2={W}
          y1={H}
          y2={H}
          stroke="var(--hairline)"
          vectorEffect="non-scaling-stroke"
        />
        <polyline
          points={pts}
          fill="none"
          stroke="var(--ink)"
          strokeWidth="2"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="text-ink-3 flex items-baseline justify-between text-[11px]">
        <span className="tnum font-mono">{price(s.min)}</span>
        <span>
          {sessionLabel(s.first.date)} – {sessionLabel(s.last.date)}
        </span>
      </div>
    </figure>
  );
}

function rangeName(r: BoardRange): string {
  return r === "1M"
    ? "one month"
    : r === "6M"
      ? "six months"
      : r === "YTD"
        ? "the year to date"
        : "one year";
}

/** One fund's chart with its range switch (radio buttons + CSS, no script). */
function PanelBody({ p }: { p: BoardPanel }) {
  const sums = BOARD_RANGES.map((r) => summarise(p.closes, r)).filter(
    (s): s is RangeSummary => s !== null,
  );
  if (!p.ready || sums.length === 0) return null;
  const def = sums.find((s) => s.range === DEFAULT_RANGE) ?? sums[0]!;
  const day = sums[0]!.last;
  return (
    <div className="m3-range" data-fund={p.symbol}>
      <p className="text-ink-2 mt-1 text-[13px]">
        <span className="tnum text-ink font-mono">{price(day.c)}</span>{" "}
        <span className="text-ink-3 font-mono text-[11px]">via {p.symbol}</span> ·
        Close, {sessionLabel(day.date)}
      </p>
      <fieldset className="mt-3 flex gap-1">
        <legend className="sr-only">{`${p.label} chart range`}</legend>
        {sums.map((s) => (
          <label key={s.range} className="m3-range-btn">
            <input
              type="radio"
              name={`rg-${p.symbol}`}
              value={s.range}
              defaultChecked={s.range === def.range}
              className="sr-only"
            />
            <span>{s.range}</span>
          </label>
        ))}
      </fieldset>
      <div className="mt-2">
        {sums.map((s) => (
          <div
            key={s.range}
            data-range={s.range}
            data-default={s.range === def.range ? "1" : undefined}
          >
            <Line s={s} label={`${p.label} fund (${p.symbol})`} />
          </div>
        ))}
      </div>
      <p className="text-ink-3 mt-2 text-[11px]">
        Fund price, not the index level; price return, excludes dividends.{" "}
        <Link href={`/quote/${p.symbol}`} className="hover:text-ink underline">
          Full chart
        </Link>
      </p>
    </div>
  );
}

function Panel({ p }: { p: BoardPanel }) {
  const body = <PanelBody p={p} />;
  if (!p.ready || p.closes.length < 2) return null;
  return (
    <div className="card p-4">
      <h3 className="text-ink text-[15px] font-bold">{p.label}</h3>
      {body}
    </div>
  );
}

/** Nasdaq: the Nasdaq 100 fund (QQQ) by default, the Composite fund (ONEQ) as an option. */
function NasdaqPanel({ qqq, oneq }: { qqq?: BoardPanel; oneq?: BoardPanel }) {
  const shown = [qqq, oneq].filter(
    (p): p is BoardPanel => !!p && p.ready && p.closes.length > 1,
  );
  if (shown.length === 0) return null;
  if (shown.length === 1) return <Panel p={shown[0]!} />;
  return (
    <div className="card m3-pick p-4">
      <h3 className="text-ink text-[15px] font-bold">Nasdaq</h3>
      <fieldset className="mt-2 flex gap-1">
        <legend className="sr-only">Nasdaq index</legend>
        {shown.map((p, k) => (
          <label key={p.symbol} className="m3-range-btn">
            <input
              type="radio"
              name="pick-nasdaq"
              value={p.symbol}
              defaultChecked={k === 0}
              className="sr-only"
            />
            <span>{p.label}</span>
          </label>
        ))}
      </fieldset>
      {shown.map((p) => (
        <PanelBody key={p.symbol} p={p} />
      ))}
    </div>
  );
}

function NysePanel({ n }: { n: NonNullable<MarketBoardData["nyse"]> }) {
  const max = Math.max(n.risers, n.fallers, 1);
  const finding = `${n.risers} of the ${n.total} NYSE-listed shares Mizaan tracks rose and ${n.fallers} fell${n.date ? ` on ${sessionLabel(n.date)}` : ""}.`;
  return (
    <div className="card p-4">
      <h3 className="text-ink text-[15px] font-bold">NYSE shares Mizaan tracks</h3>
      <p className="text-ink-2 mt-1 text-[13px]">{finding}</p>
      <svg
        viewBox="0 0 300 52"
        className="mt-3 block w-full"
        role="img"
        aria-label={finding}
      >
        <title>{finding}</title>
        <rect
          x="0"
          y="2"
          width={(n.risers / max) * 240}
          height="20"
          rx="3"
          fill="var(--gain)"
        />
        <text x={(n.risers / max) * 240 + 6} y="17" className="m3-svg-text">
          ▲ {n.risers} rose
        </text>
        <rect
          x="0"
          y="30"
          width={(n.fallers / max) * 240}
          height="20"
          rx="3"
          fill="var(--loss)"
        />
        <text x={(n.fallers / max) * 240 + 6} y="45" className="m3-svg-text">
          ▼ {n.fallers} fell
        </text>
      </svg>
      <div className="mt-3 grid grid-cols-2 gap-3 text-[12px]">
        <ul aria-label="Five biggest risers">
          {n.top.map((r) => (
            <li key={r.symbol} className="flex justify-between gap-2">
              <Link
                href={`/quote/${r.symbol}`}
                className="text-ink truncate hover:underline"
              >
                {r.symbol}
              </Link>
              <Move v={r.changePct} />
            </li>
          ))}
        </ul>
        <ul aria-label="Five biggest fallers">
          {n.bottom.map((r) => (
            <li key={r.symbol} className="flex justify-between gap-2">
              <Link
                href={`/quote/${r.symbol}`}
                className="text-ink truncate hover:underline"
              >
                {r.symbol}
              </Link>
              <Move v={r.changePct} />
            </li>
          ))}
        </ul>
      </div>
      <p className="text-ink-3 mt-2 text-[11px]">
        Not the NYSE Composite index: a count of the shares Mizaan tracks.{" "}
        <Link href="/markets/screener" className="hover:text-ink underline">
          Screener
        </Link>
      </p>
    </div>
  );
}

/** Horizontal bars from a zero line, best to worst. */
export function Bars({
  id,
  title,
  set,
  href,
  hrefLabel,
  footnote = "fund price moves, via the US-listed fund named.",
  when,
  compact = false,
}: {
  id: string;
  title: string;
  set: BarSet;
  href: string;
  hrefLabel: string;
  /** What the bars measure, after the session date. */
  footnote?: string;
  /** The time line ("Close, 17 Dec 2026" by default). */
  when?: string | null;
  /** Narrow column: tickers as labels (the name stays in the tooltip). */
  compact?: boolean;
}) {
  if (set.items.length < 3 || !set.date) return null;
  const max = Math.max(...set.items.map((i) => Math.abs(i.changePct)), 0.01);
  const best = set.items[0]!;
  const worst = set.items[set.items.length - 1]!;
  const finding = `${best.label} led (${signedPct(best.changePct)}) and ${worst.label} lagged (${signedPct(worst.changePct)}) on ${sessionLabel(set.date)}.`;
  return (
    <section aria-labelledby={id} className="card p-4">
      <h3 id={id} className="text-ink text-[15px] font-bold">
        {title}
      </h3>
      <p className="text-ink-2 mt-1 text-[13px]">{finding}</p>
      <ul className="mt-3 space-y-1.5">
        {set.items.map((i) => {
          const w = (Math.abs(i.changePct) / max) * 50;
          const x = i.changePct >= 0 ? 50 : 50 - w;
          return (
            <li
              key={i.symbol}
              className={`grid items-center gap-2 text-[12px] ${compact ? "grid-cols-[3.25rem_1fr_4.5rem]" : "grid-cols-[minmax(0,11rem)_1fr_4.5rem]"}`}
              title={
                compact
                  ? `${i.label} (${i.symbol}): ${signedPct(i.changePct)}`
                  : `${i.label} via ${i.symbol}: ${signedPct(i.changePct)}, close ${sessionLabel(i.date)}`
              }
            >
              <span className="text-ink truncate">
                {compact ? null : <>{i.label} </>}
                <span className="text-ink-3 font-mono text-[10px]">{i.symbol}</span>
                {set.older.has(i.symbol) ? (
                  <span className="text-ink-3"> · {sessionLabel(i.date)}</span>
                ) : null}
              </span>
              <svg
                viewBox="0 0 100 10"
                preserveAspectRatio="none"
                className="h-3 w-full"
                aria-hidden
              >
                <line
                  x1="50"
                  x2="50"
                  y1="0"
                  y2="10"
                  stroke="var(--line)"
                  vectorEffect="non-scaling-stroke"
                />
                <rect
                  x={x}
                  y="1"
                  width={Math.max(w, 0.4)}
                  height="8"
                  rx="1"
                  fill={i.changePct >= 0 ? "var(--gain)" : "var(--loss)"}
                />
              </svg>
              <Move v={i.changePct} className="text-right" />
            </li>
          );
        })}
      </ul>
      <p className="text-ink-3 mt-2 text-[11px]">
        {when ?? `Close, ${sessionLabel(set.date)}`} · {footnote}{" "}
        <Link href={href} className="hover:text-ink underline">
          {hrefLabel}
        </Link>
      </p>
    </section>
  );
}

export function MarketBoard({ data }: { data: MarketBoardData }) {
  const panels = data.panels.filter((p) => p.ready && p.closes.length > 1);
  const hasBars = data.sectors.items.length >= 3 || data.world.items.length >= 3;
  if (panels.length === 0 && !data.nyse && !hasBars) return null;
  return (
    <section aria-labelledby="m3-board-h" className="mt-12" data-m3-board="1">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id="m3-board-h" className="t-h3 font-editorial text-ink">
          Markets today
        </h2>
        <Link href="/data-sources" className="text-ink-3 text-[12px] hover:underline">
          {data.demo ? `${DEMO_NOTE} · ` : ""}Sources and delays
        </Link>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {panels.find((p) => p.symbol === "SPY") ? (
          <Panel p={panels.find((p) => p.symbol === "SPY")!} />
        ) : null}
        <NasdaqPanel
          qqq={panels.find((p) => p.symbol === "QQQ")}
          oneq={panels.find((p) => p.symbol === "ONEQ")}
        />
        {data.nyse ? <NysePanel n={data.nyse} /> : null}
      </div>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Bars
          id="m3-sectors-h"
          title="Sector performance today"
          set={data.sectors}
          href="/markets"
          hrefLabel="All markets"
        />
        <Bars
          id="m3-world-h"
          title="World markets today"
          set={data.world}
          href="/markets"
          hrefLabel="All markets"
        />
      </div>
    </section>
  );
}

/** "Market wrap": a big market day's numbers, above Top stories. Data, not a story. */
export function MarketWrapCard({
  wrap,
  demo,
  chart,
}: {
  wrap: Wrap;
  demo: boolean;
  /** The S&P 500 fund over one month, ending on the wrap's session. */
  chart?: RangeSummary | null;
}) {
  return (
    <section
      aria-labelledby="m3-wrap-h"
      className="accent-panel mt-8 rounded-[var(--r-card)] p-5"
    >
      <p className="t-micro text-ink-3">
        Market wrap · computed from stored prices{demo ? ` · ${DEMO_NOTE}` : ""}
      </p>
      <h2 id="m3-wrap-h" className="text-ink mt-1 font-sans text-[21px] font-bold">
        A big day for US shares: close, {sessionLabel(wrap.date)}
      </h2>
      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[14px]">
        {wrap.indices.map((i) => (
          <li key={i.symbol}>
            <span className="text-ink font-semibold">{i.label}</span>{" "}
            <span className="text-ink-3 font-mono text-[11px]">via {i.symbol}</span>{" "}
            <Move v={i.changePct} />
          </li>
        ))}
      </ul>
      {wrap.strongest || wrap.weakest ? (
        <p className="text-ink-2 mt-2 text-[14px]">
          {wrap.strongest ? (
            <>
              Strongest sector: {wrap.strongest.label}{" "}
              <Move v={wrap.strongest.changePct} />
            </>
          ) : null}
          {wrap.strongest && wrap.weakest ? " · " : null}
          {wrap.weakest ? (
            <>
              Weakest: {wrap.weakest.label} <Move v={wrap.weakest.changePct} />
            </>
          ) : null}
        </p>
      ) : null}
      {wrap.movers.length > 0 ? (
        <p className="text-ink-2 mt-2 text-[14px]">
          Biggest movers:{" "}
          {wrap.movers.map((m, k) => (
            <span key={m.symbol}>
              {k > 0 ? ", " : null}
              <Link href={`/quote/${m.symbol}`} className="text-ink hover:underline">
                {m.symbol}
              </Link>{" "}
              <Move v={m.changePct} />
            </span>
          ))}
        </p>
      ) : null}
      {chart ? (
        <div className="mt-3 max-w-[420px]">
          <Line s={chart} label="S&P 500 fund (SPY)" />
        </div>
      ) : null}
    </section>
  );
}
