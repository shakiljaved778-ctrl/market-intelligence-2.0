import Link from "next/link";
import { notFound } from "next/navigation";
import { DataShell } from "@/components/data/DataShell";
import { DataBlock, GapList, LevelList } from "@/components/data/LevelList";
import { GCC_VENUES, GULF_FEED_GAP, pegRows } from "@/lib/data/dashboards";
import { readEconomyDashboards } from "@/lib/data/read";
import { flag } from "@/lib/flags";
import { marketState } from "@/lib/market-state";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta(
  "/markets/gcc",
  "GCC markets — Gulf exchanges, economies and currencies",
  "Trading status of the Gulf exchanges, the latest GDP, inflation, jobs and current-account figures for the six GCC economies, and the Gulf currency pegs.",
);

export default async function GccMarketsPage() {
  if (!flag("dataV3")) notFound();
  const now = new Date();
  const economies = (await readEconomyDashboards(now.getTime())).filter((c) => c.gulf);
  const pegs = pegRows();
  return (
    <DataShell
      kicker="markets · gulf"
      title="GCC markets"
      subtitle="The Gulf exchanges and economies in one place. Qatar and Saudi Arabia trade Sunday to Thursday; the UAE exchanges trade Monday to Friday."
      current="/markets/gcc"
    >
      <DataBlock id="gcc-exchanges" title="Exchanges" note="trading status now">
        <ul className="border-hairline bg-surface rounded-[8px] border px-4">
          {GCC_VENUES.map((v) => {
            const st = v.session ? marketState(v.session, now) : null;
            return (
              <li
                key={v.name}
                className="border-hairline flex flex-wrap items-baseline justify-between gap-2 border-b py-2.5 last:border-0"
              >
                <span>
                  {v.page ? (
                    <Link
                      href={v.page}
                      className="text-ink hover:text-brand text-[13px] font-medium"
                    >
                      {v.name}
                    </Link>
                  ) : (
                    <span className="text-ink text-[13px] font-medium">{v.name}</span>
                  )}
                  <span className="text-ink-3 ml-2 text-[11px]">{v.country}</span>
                </span>
                <span className="text-ink-3 text-[12px]">
                  {st ? st.label : "Trading hours not yet in Mizaan's calendar"}
                </span>
              </li>
            );
          })}
        </ul>
        <GapList
          gaps={[
            {
              name: "Index levels (QE, TASI, ADX, DFM, Kuwait, Bahrain, MSX 30)",
              reason: GULF_FEED_GAP,
            },
            {
              name: "Breadth, top gainers and losers, most active",
              reason: GULF_FEED_GAP,
            },
          ]}
        />
      </DataBlock>

      <DataBlock id="gcc-economies" title="Economies" note="World Bank · annual">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {economies.map((c) => (
            <div key={c.region}>
              <h3 className="text-ink mb-2 text-[14px] font-semibold">{c.name}</h3>
              <LevelList
                rows={c.cells.flatMap((cell) => (cell.row ? [cell.row] : []))}
                empty="No figures stored yet."
              />
            </div>
          ))}
        </div>
      </DataBlock>

      <DataBlock id="gcc-pegs" title="Currencies" note="official pegs">
        <LevelList rows={pegs.rows} empty="No peg data." />
        <GapList gaps={pegs.gaps} />
      </DataBlock>
    </DataShell>
  );
}
