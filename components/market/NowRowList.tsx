import { ChangePill } from "@/components/market/ChangePill";
import type { NowRow } from "@/lib/market/markets-now";

const LATENCY: Record<string, string> = {
  live: "Live",
  delayed: "Delayed",
  daily: "Daily",
  peg: "Peg",
};

/** Stored Markets Now rows as a prose list: value, change, latency and stamp. */
export function NowRowList({ rows }: { rows: NowRow[] }) {
  return (
    <ul>
      {rows.map((r) => (
        <li key={r.key}>
          {r.label}
          {r.via ? <span className="text-text-low"> ({r.via})</span> : null}{" "}
          <span className="tnum">{r.value}</span> <ChangePill pct={r.changePct} />
          {r.latency ? (
            <span className="text-text-low text-[12px]"> · {LATENCY[r.latency]}</span>
          ) : null}
          {r.stamp ? (
            <>
              <br />
              <span className="text-text-low text-[12px]">{r.stamp}</span>
            </>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
