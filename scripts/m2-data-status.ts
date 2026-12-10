/**
 * READ-ONLY data status for Mizaan 2.0 Workstream 3 (master prompt §6): which
 * tracked instruments have stored daily history (candles_daily) and how far
 * it reaches, what the EOD history plan would fetch next, and which stored
 * quotes are current. Calls no provider and writes nothing.
 * Run by .github/workflows/m2-data-status.yml.
 */
import { candleDateSpans } from "@/lib/db/queries/candles";
import { historySymbols } from "@/lib/jobs/tracked";
import { planHistoryRefresh } from "@/lib/jobs/tasks";
import { getQuotes } from "@/lib/market/service";
import { INSTRUMENTS } from "@/content/instruments";

async function main(): Promise<void> {
  const symbols = historySymbols();
  const spans = await candleDateSpans(symbols);
  const now = new Date();
  const plan = planHistoryRefresh(symbols, spans, now);
  const days = (a: string, b: string) =>
    Math.round(
      (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000,
    );
  let none = 0;
  let shallow = 0;
  let stale = 0;
  console.log("== Daily history (candles_daily) per history symbol ==");
  for (const s of symbols) {
    const sp = spans.get(s.toUpperCase());
    if (!sp) {
      none++;
      console.log(`${s.padEnd(6)} none`);
      continue;
    }
    const depth = days(sp.first, sp.last);
    const age = days(sp.last, now.toISOString().slice(0, 10));
    if (depth < 4 * 365) shallow++;
    if (age > 10) stale++;
    console.log(
      `${s.padEnd(6)} ${sp.first} → ${sp.last} (${depth} days deep, last ${age} days ago)`,
    );
  }
  console.log(
    `\nhistory symbols: ${symbols.length}; none: ${none}; shallow (<4y): ${shallow}; stale (>10d): ${stale}`,
  );
  console.log(
    `next EOD plan: full ${plan.full.join(", ")} | recent ${plan.recent.length}`,
  );

  console.log("\n== Stored quotes ==");
  const all = INSTRUMENTS.map((i) => i.symbol);
  const quotes = await getQuotes(all);
  const missing = all.filter((s) => !quotes.get(s)?.value);
  console.log(
    `instruments: ${all.length}; with a stored quote: ${all.length - missing.length}`,
  );
  console.log(`without a quote: ${missing.join(", ")}`);
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
