import { ChangePill } from "@/components/market/ChangePill";
import type { BriefingMarketRow } from "@/lib/briefing";

/** Mizaan 2.0 (§8.7): the briefing's markets as a table, each value with its source and time. */
export function BriefMarketTable({ rows }: { rows: BriefingMarketRow[] }) {
  return (
    <div className="not-prose border-hairline bg-surface overflow-x-auto rounded-[8px] border">
      <table className="w-full min-w-[460px] text-[13px]">
        <thead>
          <tr className="border-hairline border-b">
            <th scope="col" className="text-ink-3 px-3.5 py-2 text-left font-normal">
              Market
            </th>
            <th scope="col" className="text-ink-3 px-3.5 py-2 text-right font-normal">
              Level
            </th>
            <th scope="col" className="text-ink-3 px-3.5 py-2 text-right font-normal">
              Change
            </th>
            <th scope="col" className="text-ink-3 px-3.5 py-2 text-left font-normal">
              Source and time
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.name} className="border-hairline border-b last:border-0">
              <th scope="row" className="text-ink px-3.5 py-2 text-left font-medium">
                {m.name}
              </th>
              <td className="tnum text-ink px-3.5 py-2 text-right">{m.value}</td>
              <td className="px-3.5 py-2 text-right">
                <ChangePill pct={m.changePct} className="text-[12px]" />
              </td>
              <td className="text-ink-3 px-3.5 py-2 text-[11px]">{m.stamp}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
