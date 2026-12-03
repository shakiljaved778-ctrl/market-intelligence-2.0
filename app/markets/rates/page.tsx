import { notFound } from "next/navigation";
import { DataShell } from "@/components/data/DataShell";
import { DataBlock, GapList, LevelList } from "@/components/data/LevelList";
import { NoData } from "@/components/market/Provenance";
import { MacroChart } from "@/components/economy/MacroChart";
import { readRatesDashboard } from "@/lib/data/read";
import { flag } from "@/lib/flags";
import { formatAsOf } from "@/lib/market/provenance";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta(
  "/markets/rates",
  "Rates — Treasury curve and central bank rates",
  "The US Treasury yield curve, the Fed funds and ECB deposit rates, and the main curve spreads — each with its source and date.",
);

export default async function RatesPage() {
  if (!flag("dataV3")) notFound();
  const d = await readRatesDashboard(Date.now());
  return (
    <DataShell
      kicker="markets · rates"
      title="Rates"
      subtitle="Yields and policy rates are percentages, so they are never converted between currencies. Changes in rates are shown in percentage points on the series pages."
      current="/markets/rates"
    >
      <DataBlock id="rates-curve" title="US Treasury yield curve" note="% by tenor">
        {d.curve.points.length >= 3 ? (
          <div className="card p-4">
            <p className="text-ink-3 text-[11px]">
              {d.curve.source}
              {d.curve.asOf ? ` · ${formatAsOf(d.curve.asOf, true)}` : ""}
            </p>
            <div className="mt-3">
              <MacroChart
                data={d.curve.points.map((c) => ({ date: c.tenor, value: c.yieldPct }))}
                variant="full"
                unit="%"
              />
            </div>
            <table className="mt-3 w-full text-[12px]">
              <caption className="sr-only">Treasury yields by tenor</caption>
              <tbody>
                <tr>
                  {d.curve.points.map((p) => (
                    <th key={p.tenor} scope="col" className="text-ink-3 font-normal">
                      {p.tenor}
                    </th>
                  ))}
                </tr>
                <tr>
                  {d.curve.points.map((p) => (
                    <td key={p.tenor} className="tnum text-ink text-center">
                      {p.yieldPct.toFixed(2)}%
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        ) : (
          <NoData>
            The yield curve appears once at least three tenors are stored.
          </NoData>
        )}
      </DataBlock>
      <DataBlock id="rates-policy" title="Policy rates">
        <LevelList rows={d.policy} empty="No policy rates are stored yet." />
      </DataBlock>
      <DataBlock id="rates-spreads" title="Spreads and mortgages">
        <LevelList rows={d.spreads} empty="No spreads are stored yet." />
        <GapList gaps={d.gaps} />
      </DataBlock>
    </DataShell>
  );
}
