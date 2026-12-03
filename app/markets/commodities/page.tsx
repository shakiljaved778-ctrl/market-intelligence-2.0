import { notFound } from "next/navigation";
import { DataShell } from "@/components/data/DataShell";
import { DataBlock, GapList, LevelList } from "@/components/data/LevelList";
import { readCommoditiesDashboard } from "@/lib/data/read";
import { flag } from "@/lib/flags";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta(
  "/markets/commodities",
  "Commodities — oil, gas, LNG, metals and grains",
  "Brent, WTI and Henry Hub daily spot prices, monthly LNG, European gas, copper, aluminium and wheat prices, each with its source and date.",
);

export default async function CommoditiesPage() {
  if (!flag("dataV3")) notFound();
  const d = await readCommoditiesDashboard(Date.now());
  return (
    <DataShell
      kicker="markets · commodities"
      title="Commodities"
      subtitle="Energy spot prices published daily by the US EIA, and monthly average prices from the IMF, both via FRED. Monthly values are averages for the month shown, not today's price."
      current="/markets/commodities"
    >
      <DataBlock id="cmd-daily" title="Energy, daily" note="EIA via FRED">
        <LevelList rows={d.daily} empty="No daily energy prices are stored yet." />
      </DataBlock>
      <DataBlock
        id="cmd-monthly"
        title="Gas, LNG, metals and grains"
        note="IMF monthly averages via FRED"
      >
        <LevelList
          rows={d.monthly}
          empty="No monthly commodity prices are stored yet."
        />
      </DataBlock>
      <DataBlock id="cmd-proxy" title="Gold">
        <LevelList
          rows={d.proxies}
          empty="No current price is stored for the gold fund."
        />
        <GapList gaps={d.gaps} />
      </DataBlock>
    </DataShell>
  );
}
