/**
 * READ-ONLY probe for the v3 Phase 2 data series (lib/economy/series.ts, group
 * "world"): asks FRED and the World Bank for each one and prints how many
 * observations came back and the latest. Stores nothing. Run from the Actions
 * runner (.github/workflows/probe-sources.yml) because the build sandbox
 * cannot reach either API.
 */
import { seriesInGroup } from "@/lib/economy/series";
import { fredSeries } from "@/lib/providers/fred";
import { worldBankSeries } from "@/lib/providers/worldbank";
import { dbSeriesObservations } from "@/lib/db/queries/market";
import { M3_VOL_SERIES } from "@/lib/economy/series";
import { fetchCot } from "@/lib/providers/cftc";

/** Keyless check of a FRED id through its public CSV (probe only, read-only). */
async function fredCsv(id: string): Promise<{ date: string; value: number }[]> {
  try {
    const res = await fetch(
      `https://fred.stlouisfed.org/graph/fredgraph.csv?id=${id}`,
      {
        signal: AbortSignal.timeout(15_000),
        headers: { "user-agent": "mizaan-probe" },
      },
    );
    if (!res.ok) return [];
    return (await res.text())
      .trim()
      .split("\n")
      .slice(1)
      .map((l) => l.split(","))
      .filter(([, v]) => v !== undefined && v !== "." && v !== "")
      .map(([d, v]) => ({ date: d!, value: Number(v) }));
  } catch {
    return [];
  }
}

async function main(): Promise<void> {
  const list = seriesInGroup("world");
  let ok = 0;
  for (const cfg of list) {
    const obs =
      cfg.provider === "fred"
        ? process.env.FRED_API_KEY
          ? await fredSeries(cfg.code, cfg.historyDays)
          : await fredCsv(cfg.code)
        : await worldBankSeries(cfg.country ?? "", cfg.code);
    const last = obs.at(-1);
    if (obs.length > 0) ok += 1;
    // The World Bank throttles bursts: space the calls.
    if (cfg.provider === "worldbank") await new Promise((r) => setTimeout(r, 400));
    console.log(
      `${obs.length > 0 ? "OK  " : "NONE"} ${cfg.id.padEnd(32)} n=${String(obs.length).padStart(4)} last=${last ? `${last.date} ${last.value}` : "-"}  (${cfg.name})`,
    );
  }
  console.log(`\n${ok} of ${list.length} series returned data`);
  // What the macro job has actually stored (after a deploy), when a database is set.
  if (process.env.POSTGRES_URL) {
    const ids = list.map((c) => c.id);
    const stored = new Map<string, number>();
    for (const o of await dbSeriesObservations(ids, 365 * 30))
      stored.set(o.seriesId, (stored.get(o.seriesId) ?? 0) + 1);
    console.log("\nstored in the database:");
    for (const id of ids) console.log(`  ${id.padEnd(32)} ${stored.get(id) ?? 0}`);
  }
  if (!process.env.FRED_API_KEY)
    console.log("note: FRED_API_KEY not set, FRED rows read NONE");

  // Front page enhancement 7.2 (E4): the four volatility series (keyless
  // CSV) and the CFTC Commitments of Traders markets.
  console.log("\n== FRED volatility series (front page enhancement) ==");
  for (const cfg of M3_VOL_SERIES) {
    const obs = await fredCsv(cfg.code);
    const last = obs.at(-1);
    console.log(
      `${obs.length > 0 ? "OK  " : "NONE"} ${cfg.code.padEnd(8)} n=${obs.length} last=${last ? `${last.date} ${last.value}` : "-"}`,
    );
  }
  console.log("\n== CFTC Commitments of Traders ==");
  try {
    const rows = await fetchCot();
    for (const r of rows)
      console.log(
        `${r.label.padEnd(22)} ${r.reportDate} net=${r.net} change=${r.netChange} oi=${r.openInterest} (${r.market})`,
      );
    console.log(`${rows.length} of 5 markets returned`);
  } catch (err) {
    console.log(`CFTC fetch failed: ${String(err)}`);
  }
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
