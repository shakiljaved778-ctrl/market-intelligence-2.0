import { notFound } from "next/navigation";
import { DataShell } from "@/components/data/DataShell";
import { DataBlock, GapList, LevelList } from "@/components/data/LevelList";
import { readFxDashboard } from "@/lib/data/read";
import { flag } from "@/lib/flags";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta(
  "/markets/fx",
  "Currencies — majors, emerging markets and Gulf pegs",
  "ECB reference rates for the major and emerging-market currencies against the US dollar, and the Gulf currency pegs shown as pegs — every rate with its source and date.",
);

export default async function FxPage() {
  if (!flag("dataV3")) notFound();
  const d = await readFxDashboard();
  return (
    <DataShell
      kicker="markets · currencies"
      title="Currencies"
      subtitle="Daily ECB reference rates against the US dollar. Gulf currencies are pegged to the dollar, so they are shown as their official peg, not as a market move."
      current="/markets/fx"
    >
      <DataBlock
        id="fx-majors"
        title="Major currencies"
        note="ECB reference rate · daily"
      >
        <LevelList rows={d.majors} empty="No reference rates are stored yet." />
      </DataBlock>
      <DataBlock id="fx-em" title="Emerging markets" note="ECB reference rate · daily">
        <LevelList rows={d.em} empty="No emerging-market rates are stored yet." />
      </DataBlock>
      <DataBlock id="fx-gulf" title="Gulf currencies" note="official pegs">
        <LevelList rows={d.pegs} empty="No peg data." />
      </DataBlock>
      <DataBlock id="fx-dollar" title="The dollar">
        <LevelList
          rows={d.dollar ? [d.dollar] : []}
          empty="No current price is stored for the dollar index fund."
        />
        <GapList gaps={d.gaps} />
      </DataBlock>
    </DataShell>
  );
}
