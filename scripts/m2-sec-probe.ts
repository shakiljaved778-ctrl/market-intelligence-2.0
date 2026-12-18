/**
 * READ-ONLY probe for Mizaan 2.0 §8.1: fetches two companies' SEC company
 * facts through lib/providers/sec-xbrl.ts and prints the parsed years. Writes
 * nothing to the database. Run by .github/workflows/m2-data-status.yml.
 */
import { fetchSecFacts } from "@/lib/providers/sec-xbrl";

async function main(): Promise<void> {
  for (const sym of ["AAPL", "JPM"]) {
    const f = await fetchSecFacts(sym);
    if (!f) {
      console.log(`${sym}: no facts`);
      continue;
    }
    console.log(`${sym}: ${f.entityName} (CIK ${f.cik})`);
    for (const y of f.years)
      console.log(
        `  ${y.year}  revenue ${y.revenue ?? "—"}  net ${y.netIncome ?? "—"}  EPS ${y.epsDiluted ?? "—"}  net margin ${y.netMargin === null ? "—" : (y.netMargin * 100).toFixed(1) + "%"}`,
      );
  }
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
