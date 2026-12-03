import Link from "next/link";
import { ChangePill } from "@/components/market/ChangePill";
import { NoData } from "@/components/market/Provenance";
import { stampText } from "@/lib/market/provenance";
import type { LevelRow } from "@/lib/market/levels";
import type { Gap } from "@/lib/data/dashboards";

/**
 * v3 Phase 2 (`dataV3`): stored values as a list — name, value with unit,
 * change, and the source-and-time stamp on every row; "Stale" when a value is
 * older than its cadence allows. Built from existing tokens and classes only.
 */
function fmt(v: number, unit?: string): string {
  const d = unit === "USD bn" ? 0 : Math.abs(v) < 10 ? 4 : 2;
  const digits = unit && unit.startsWith("%") ? 2 : d;
  return v.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function Row({ r }: { r: LevelRow }) {
  const stamp = stampText(
    { source: r.source, asOf: r.asOf, cadence: r.cadence, demo: r.demo },
    r.cadence === "pegged" || r.cadence === "annual",
  );
  const name = (
    <span className="min-w-0">
      <span className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-ink text-[13px] font-medium">{r.name}</span>
        {r.note ? <span className="text-ink-3 text-[11px]">{r.note}</span> : null}
        {r.stale ? <span className="t-micro text-signal-strong">Stale</span> : null}
      </span>
      {stamp ? (
        <span className="text-ink-3 mt-0.5 block text-[11px]">{stamp}</span>
      ) : null}
    </span>
  );
  return (
    <li className="border-hairline flex items-center justify-between gap-3 border-b py-2.5 last:border-0">
      {r.href ? (
        <Link href={r.href} className="hover:text-brand min-w-0">
          {name}
        </Link>
      ) : (
        name
      )}
      <span className="flex shrink-0 items-center gap-3">
        <span className="tnum text-ink text-right text-[13px]">
          {fmt(r.value, r.unit)}
          {r.unit ? (
            <span className="text-ink-4 ml-1 text-[11px]">{r.unit}</span>
          ) : null}
        </span>
        {r.changePct !== null ? (
          <ChangePill pct={r.changePct} className="w-[68px] justify-end text-[12px]" />
        ) : (
          <span aria-hidden className="w-[68px]" />
        )}
      </span>
    </li>
  );
}

export function LevelList({ rows, empty }: { rows: LevelRow[]; empty: string }) {
  if (rows.length === 0) return <NoData>{empty}</NoData>;
  return (
    <ul className="border-hairline bg-surface rounded-[8px] border px-4">
      {rows.map((r) => (
        <Row key={`${r.symbol}-${r.name}`} r={r} />
      ))}
    </ul>
  );
}

/** Instruments the current sources do not supply: named, with the reason — never a number. */
export function GapList({ gaps }: { gaps: Gap[] }) {
  if (gaps.length === 0) return null;
  return (
    <div className="mt-4">
      <p className="t-micro text-ink-3 mb-1">Not shown, and why</p>
      <ul className="text-ink-3 space-y-1 text-[12px]">
        {gaps.map((g) => (
          <li key={g.name}>
            <span className="text-ink-2">{g.name}</span> — {g.reason}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** A titled block on a dashboard page. */
export function DataBlock({
  id,
  title,
  note,
  children,
}: {
  id: string;
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="mt-10">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={id} className="t-h3 font-editorial text-ink">
          {title}
        </h2>
        {note ? <span className="t-micro text-ink-3">{note}</span> : null}
      </div>
      {children}
    </section>
  );
}
