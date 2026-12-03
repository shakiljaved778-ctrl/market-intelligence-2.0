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
    console.log(
      `${obs.length > 0 ? "OK  " : "NONE"} ${cfg.id.padEnd(32)} n=${String(obs.length).padStart(4)} last=${last ? `${last.date} ${last.value}` : "-"}  (${cfg.name})`,
    );
  }
  console.log(`\n${ok} of ${list.length} series returned data`);
  if (!process.env.FRED_API_KEY)
    console.log("note: FRED_API_KEY not set, FRED rows read NONE");
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
