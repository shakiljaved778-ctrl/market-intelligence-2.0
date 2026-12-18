import { notFound } from "next/navigation";
import { DataShell } from "@/components/data/DataShell";
import { DataBlock, GapList, LevelList } from "@/components/data/LevelList";
import { readCryptoDashboard } from "@/lib/data/read";
import { flag } from "@/lib/flags";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta(
  "/markets/crypto",
  "Crypto — the largest digital assets Mizaan tracks",
  "Prices and 24-hour moves for the largest digital assets Mizaan tracks, from CoinGecko, each with its time.",
);

export default async function CryptoPage() {
  if (!flag("dataV3")) notFound();
  const rows = await readCryptoDashboard();
  return (
    <DataShell
      kicker="markets · crypto"
      title="Crypto"
      subtitle={`The ${rows.length || ""} largest digital assets Mizaan tracks, by market capitalisation. Moves are over 24 hours: crypto trades every day. Information only, not investment advice.`}
      current="/markets/crypto"
    >
      <DataBlock id="crypto-top" title="By market capitalisation" note="CoinGecko">
        <LevelList rows={rows} empty="No crypto prices are stored yet." />
        <GapList
          gaps={[
            {
              name: "Bitcoin dominance and total crypto market value",
              reason: "Not collected by Mizaan yet",
            },
          ]}
        />
        {flag("m3Brand") ? (
          // CoinGecko's free plan asks for a linked credit (front page enhancement 4.1).
          <p className="t-micro text-ink-3 mt-3">
            <a
              href="https://www.coingecko.com"
              rel="noopener"
              className="hover:text-ink underline"
            >
              Crypto data provided by CoinGecko
            </a>
          </p>
        ) : null}
      </DataBlock>
    </DataShell>
  );
}
