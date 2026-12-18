/**
 * Front page enhancement §10: "A replay of 17 December shows the Market wrap
 * card." Reads the STORED daily closes of the index and sector funds from
 * production, cuts them at a session date (default 2026-12-17) and runs the
 * same marketWrap() the homepage uses. Also prints stored closes per board
 * fund. READ-ONLY: no writes, no vendor or model calls.
 *
 *   POSTGRES_URL=… pnpm tsx scripts/m3-wrap-replay.ts [YYYY-MM-DD]
 */
import { INDEX_FUNDS, SECTOR_FUNDS } from "@/content/funds";
import { dbDailyCloses } from "@/lib/db/queries/candles";
import { MIX_CONFIG } from "@/lib/news/mix";
import { barSet, lastMove, marketWrap, signedPct } from "@/lib/market/market-board";

async function main(): Promise<void> {
  if (!process.env.POSTGRES_URL) throw new Error("POSTGRES_URL is not set");
  const day = process.argv[2] ?? "2026-12-17";
  const symbols = [...INDEX_FUNDS, ...SECTOR_FUNDS].map((f) => f.symbol);
  const since = new Date(Date.parse(`${day}T00:00:00Z`) - 400 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const all = await dbDailyCloses(symbols, since);
  const cut = new Map(
    [...all].map(([s, list]) => [s, list.filter((c) => c.date <= day)]),
  );
  console.log(`# Market wrap replay — session ${day}`);
  for (const s of symbols)
    console.log(
      `${s.padEnd(5)} ${String(all.get(s)?.length ?? 0).padStart(4)} stored closes`,
    );
  const wrap = marketWrap(
    INDEX_FUNDS.slice(0, 2).map((f) => ({
      symbol: f.symbol,
      label: f.label,
      move: lastMove(cut.get(f.symbol) ?? []),
    })),
    barSet(SECTOR_FUNDS, cut),
    [],
    MIX_CONFIG.breaking.indexMovePct,
  );
  if (!wrap) {
    console.log(
      `\nNo Market wrap for ${day} (no 2% move, or the closes are not stored yet).`,
    );
    return;
  }
  console.log(`\nMarket wrap SHOWN for ${wrap.date}:`);
  for (const i of wrap.indices)
    console.log(`  ${i.label} via ${i.symbol}: ${signedPct(i.changePct)}`);
  if (wrap.strongest)
    console.log(
      `  strongest sector: ${wrap.strongest.label} ${signedPct(wrap.strongest.changePct)}`,
    );
  if (wrap.weakest)
    console.log(
      `  weakest sector: ${wrap.weakest.label} ${signedPct(wrap.weakest.changePct)}`,
    );
}

main().then(
  () => process.exit(0),
  (err: unknown) => {
    console.error(err);
    process.exit(1);
  },
);
