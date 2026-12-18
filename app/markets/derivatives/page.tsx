import { notFound } from "next/navigation";
import { DataShell } from "@/components/data/DataShell";
import { DerivativesStrip } from "@/components/market/FundsDesk";
import { flag } from "@/lib/flags";
import { readDerivatives } from "@/lib/market/funds-read";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta(
  "/markets/derivatives",
  "Futures and options",
  "Expected volatility for US shares, oil and gold, and the CFTC's weekly futures positioning, explained in plain words.",
);

/** Front page enhancement 7.2 (m3Funds): futures and options, information only. */
export default async function DerivativesPage() {
  if (!flag("m3Funds")) notFound();
  const d = await readDerivatives();
  return (
    <DataShell
      kicker="markets · derivatives"
      title="Futures and options"
      subtitle="What the options market expects, and how large speculators are positioned in futures. Information only: no trade ideas, strikes or signals."
      current="/markets/derivatives"
    >
      {d.vol.length === 0 && !d.cot ? (
        <p className="text-ink-3 text-[14px]">
          No volatility or positioning data is stored yet.
        </p>
      ) : (
        <DerivativesStrip d={d} full />
      )}
    </DataShell>
  );
}
