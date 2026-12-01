/**
 * Read-only end-to-end check of the Wall Street sources (2026-12-01): runs the
 * real ingest for the new sources only, then the topic classifier and the
 * Wall Street rules on what came back. Stores nothing (no database, no cache
 * beyond this process). Run by .github/workflows/probe-sources.yml.
 */
import { classify } from "@/lib/curation/classify";
import { loadSources } from "@/lib/curation/config";
import { ingestAll } from "@/lib/curation/ingest";
import { wallStreetKind } from "@/lib/news/wall-street";
import type { WireCluster } from "@/lib/news/read";

const IDS = ["sec-edgar-8k", "sec-edgar-424b4", "cbo-publications", "fed-press"];

async function main(): Promise<void> {
  const sources = loadSources().filter((s) => IDS.includes(s.id));
  const started = Date.now();
  const res = await ingestAll(sources);
  console.log(`\ningest took ${((Date.now() - started) / 1000).toFixed(1)} s`);
  console.log(`per source: ${JSON.stringify(res.perSource)}`);
  for (const id of IDS) {
    const items = res.articles.filter((a) => a.sourceId === id);
    console.log(`\n## ${id}: ${items.length} items`);
    for (const a of items.slice(0, 25)) {
      const c = classify(a.headline, a.dek);
      const kind = wallStreetKind({
        slug: "x",
        title: a.headline,
        dek: a.dek,
        section: "markets",
        region: "GLOBAL",
        tickers: c.tickers,
        topics: c.topics,
        entities: c.entities,
        sourceIds: [a.sourceId],
      } as unknown as WireCluster);
      console.log(
        `  ${a.publishedAt.slice(0, 16)} [${kind ?? "-"}] ${a.headline}${c.tickers.length ? ` {${c.tickers.join(",")}}` : ""}`,
      );
      if (id !== "fed-press" && items.indexOf(a) < 2)
        console.log(`      dek: ${a.dek}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
