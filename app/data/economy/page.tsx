import { notFound } from "next/navigation";
import { DataShell } from "@/components/data/DataShell";
import { DataBlock, LevelList } from "@/components/data/LevelList";
import { readEconomyDashboards } from "@/lib/data/read";
import { flag } from "@/lib/flags";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta(
  "/data/economy",
  "Economies — country dashboards",
  "GDP, growth, inflation, unemployment and current-account balances for the US, the euro area, the UK, China, India, Japan and the six GCC economies, from the World Bank.",
);

export default async function EconomyDataPage() {
  if (!flag("dataV3")) notFound();
  const countries = await readEconomyDashboards(Date.now());
  const block = (gulf: boolean) => (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
      {countries
        .filter((c) => c.gulf === gulf)
        .map((c) => (
          <div key={c.region}>
            <h3 className="text-ink mb-2 text-[14px] font-semibold">{c.name}</h3>
            <LevelList
              rows={c.cells.flatMap((cell) => (cell.row ? [cell.row] : []))}
              empty="No figures stored yet."
            />
            {c.cells.some((cell) => !cell.row) ? (
              <p className="text-ink-4 mt-1 text-[11px]">
                Not published by the World Bank or not yet stored:{" "}
                {c.cells
                  .filter((cell) => !cell.row)
                  .map((cell) => cell.label.toLowerCase())
                  .join(", ")}
                .
              </p>
            ) : null}
          </div>
        ))}
    </div>
  );
  return (
    <DataShell
      kicker="data · economies"
      title="Economies"
      subtitle="Annual figures from the World Bank, each with the year it refers to. The World Bank publishes with a lag of one to two years; monthly US data is on the Economy page. Purchasing managers' indices need a licence Mizaan does not hold."
      current="/data/economy"
    >
      <DataBlock id="eco-gulf" title="Gulf economies" note="World Bank · annual">
        {block(true)}
      </DataBlock>
      <DataBlock id="eco-world" title="Major economies" note="World Bank · annual">
        {block(false)}
      </DataBlock>
    </DataShell>
  );
}
