/**
 * Front page enhancement 4.3: sub-headline coverage of the homepage's lead and
 * Top stories, from the CURRENT production database. "Before" is a line under
 * the headline today (the source summary, when it does not repeat the
 * headline); "after" is the m3Brand sub-headline (lib/news/subheadline.ts).
 * READ-ONLY: no database or cache writes, no model or vendor calls.
 *
 *   POSTGRES_URL=… NEXT_PUBLIC_FLAG_M3_BRAND=1 pnpm tsx scripts/subheadline-coverage.ts
 */
import { appendFileSync } from "node:fs";
import { loadSources } from "@/lib/curation/config";
import { flag } from "@/lib/flags";
import { pickFeatured } from "@/lib/news/featured";
import { buildHomeV2 } from "@/lib/news/home-v2";
import { readWire } from "@/lib/news/read";

const lines: string[] = [];
const out = (s = "") => {
  console.log(s);
  lines.push(s);
};

async function main(): Promise<void> {
  if (!process.env.POSTGRES_URL) throw new Error("POSTGRES_URL is not set");
  if (!flag("m3Brand")) throw new Error("Run with NEXT_PUBLIC_FLAG_M3_BRAND=1");
  const clusters = await readWire();
  const tiers: Record<string, string> = {};
  for (const s of loadSources()) tiers[s.id] = s.tier;
  const home = buildHomeV2(clusters, {
    now: Date.now(),
    featured: pickFeatured(clusters),
    sourceKinds: tiers,
  });
  const shown = [home.lead, ...home.top].filter(
    (c): c is NonNullable<typeof c> => c != null,
  );
  let before = 0;
  let after = 0;
  out(`# Sub-headline coverage — ${new Date().toISOString()}`);
  out("");
  out(
    "| # | Headline | Before (summary line) | After (m3Brand) | Source of the line |",
  );
  out("|---|---|---|---|---|");
  shown.forEach((c, i) => {
    const b = c.dek ? "yes" : "—";
    const a = c.subheadline?.text ?? null;
    if (c.dek) before++;
    if (a) after++;
    out(
      `| ${i + 1} | ${c.title.replace(/\|/g, "/")} | ${b} | ${a ? a.replace(/\|/g, "/") : "—"} | ${c.subheadline?.kind ?? "none"} |`,
    );
  });
  out("");
  out(
    `Lead + Top stories: ${shown.length}. With a line under the headline: before ${before}/${shown.length}, after ${after}/${shown.length}.`,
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
