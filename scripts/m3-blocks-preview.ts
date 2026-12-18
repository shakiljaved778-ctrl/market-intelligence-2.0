/**
 * Front page enhancement, Phase 3 gate: the stories each new homepage block
 * would show from the CURRENT production database — Top stories, Editor's
 * Picks, Tech & AI, Wall Street, Trending — with routine notices and repeats
 * removed as the page does. READ-ONLY: no writes, no model or vendor calls.
 *
 *   POSTGRES_URL=… NEXT_PUBLIC_FLAG_M3_DESKS=1 pnpm tsx scripts/m3-blocks-preview.ts
 */
import { appendFileSync } from "node:fs";
import { loadSources } from "@/lib/curation/config";
import { flag } from "@/lib/flags";
import {
  editorsPicks,
  isRoutine,
  liveWireAllowed,
  techDesk,
  techTier,
} from "@/lib/news/desks";
import { editorsPins } from "@/lib/news/editors-picks";
import { pickFeatured } from "@/lib/news/featured";
import { buildHomeV2 } from "@/lib/news/home-v2";
import { materiality } from "@/lib/news/materiality";
import { readWire, type WireCluster } from "@/lib/news/read";

const lines: string[] = [];
const out = (s = "") => {
  console.log(s);
  lines.push(s);
};
const row = (c: WireCluster, extra = "") =>
  `| ${c.title.replace(/\|/g, "/")} | ${c.section} | ${c.region} | ${c.imageKind ?? (c.imageUrl ? "photo" : "art")} | ${extra} |`;

async function main(): Promise<void> {
  if (!process.env.POSTGRES_URL) throw new Error("POSTGRES_URL is not set");
  if (!flag("m3Desks")) throw new Error("Run with NEXT_PUBLIC_FLAG_M3_DESKS=1");
  const now = Date.now();
  const clusters = await readWire();
  const tiers: Record<string, string> = {};
  for (const s of loadSources()) tiers[s.id] = s.tier;
  const home = buildHomeV2(clusters, {
    now,
    featured: pickFeatured(clusters),
    sourceKinds: tiers,
  });
  const wallStreet = home.wallStreet.filter((p) => !isRoutine(p.cluster));
  const used = new Set<string>([
    ...(home.lead ? [home.lead.slug] : []),
    ...home.top.map((c) => c.slug),
    ...wallStreet.map((p) => p.cluster.slug),
  ]);
  const picks = editorsPicks(clusters, {
    now,
    used,
    score: (c) => materiality(c, { now }).score,
    pins: editorsPins(),
  });
  for (const p of picks) used.add(p.cluster.slug);
  const tech = techDesk(clusters, { now, used });
  const taken = new Set([
    ...picks.map((p) => p.cluster.slug),
    ...tech.map((c) => c.slug),
  ]);
  const trending = home.trending.filter((c) => !taken.has(c.slug) && !isRoutine(c));

  out(`# Homepage blocks (m3Desks) — ${new Date(now).toISOString()}`);
  const head = "| Headline | Section | Region | Image | Note |\n|---|---|---|---|---|";
  out("\n## Top stories");
  out(head);
  for (const c of [home.lead, ...home.top].filter((x): x is WireCluster => !!x))
    out(row(c));
  out("\n## Editor's Picks");
  out(head);
  for (const p of picks)
    out(
      row(
        p.cluster,
        `${p.desk ?? "—"}${p.pinned ? ", pinned" : ""}; why: ${p.cluster.whyItMatters ? "yes" : "—"}`,
      ),
    );
  out("\n## Wall Street");
  out(head);
  for (const p of wallStreet) out(row(p.cluster, p.kind));
  out(`(routine notices removed: ${home.wallStreet.length - wallStreet.length})`);
  out("\n## Tech & AI");
  out(head);
  for (const c of tech) out(row(c, `tier ${techTier(c)}`));
  out("\n## Trending");
  out(head);
  for (const c of trending) out(row(c));
  out(`(removed: ${home.trending.length - trending.length} routine or shown above)`);
  const live = clusters.slice(0, 60);
  out(
    `\nLive wire: of the top 60 wire stories, ${live.filter(liveWireAllowed).length} are finance, economy, deals, energy, crypto or technology; ${live.length - live.filter(liveWireAllowed).length} would leave the Live wire.`,
  );
  const shown = [
    home.lead,
    ...home.top,
    ...picks.map((p) => p.cluster),
    ...tech,
  ].filter((x): x is WireCluster => !!x);
  out(
    `Images on these blocks: ${shown.filter((c) => c.imageUrl).length}/${shown.length} with a photo or chart; ${shown.filter((c) => !c.imageUrl).length} drawn covers.`,
  );
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n");
}

main().then(
  () => process.exit(0),
  (err: unknown) => {
    console.error(err);
    process.exit(1);
  },
);
