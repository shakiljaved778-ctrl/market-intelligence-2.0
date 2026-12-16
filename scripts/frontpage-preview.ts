/**
 * Front page v2, Phase 1 check: the Lead Stack the engine would choose from
 * the CURRENT production database, with every score and region label.
 * READ-ONLY: no database writes, no cache writes, no model or vendor calls.
 *
 *   POSTGRES_URL=… pnpm tsx scripts/frontpage-preview.ts
 */
import { appendFileSync } from "node:fs";
import { computeStack } from "@/lib/ranking/stack";
import type { RankedStory } from "@/lib/ranking/rankStories";

const lines: string[] = [];
const out = (s = "") => {
  console.log(s);
  lines.push(s);
};

const pct = (v: number) => v.toFixed(2);
const row = (s: RankedStory) =>
  `${s.score.toFixed(1).padStart(6)} | ${s.pool === "intl" ? "INTL" : "ME  "} | ${s.eventType.padEnd(13)} ${String(s.eventWeight).padStart(3)} | mag ${pct(s.magnitude)} auth ${pct(s.authority)} corr ${pct(s.corroboration)} decay ${pct(s.decay)} | ${String(s.sourceCount).padStart(2)} src | ${String(Math.round(s.ageMinutes / 6) / 10).padStart(5)} h | ${s.cluster.title}`;

async function main(): Promise<void> {
  if (!process.env.POSTGRES_URL) throw new Error("POSTGRES_URL is not set");
  const now = Date.now();
  const stack = await computeStack(now);
  const intl = stack.ranked.filter((s) => s.pool === "intl");
  const me = stack.ranked.filter((s) => s.pool === "me");

  out(`# Lead Stack preview — ${new Date(now).toISOString()}`);
  out("");
  out(
    `Finance and economy candidates: ${stack.ranked.length} (International ${intl.length}, Middle East ${me.length}). Slow-news fill used: ${stack.slowNews ? "yes" : "no"}.`,
  );
  out(
    `Breaking: ${stack.breaking ? `${stack.breaking.pool.toUpperCase()} · ${stack.breaking.cluster.title}` : "none"}`,
  );
  out("");
  out("```");
  out(
    " slot | pool | badges | score | event, weight | factors | sources | age | headline",
  );
  for (const s of stack.slots) {
    if (s.kind === "wrap") {
      out(`    1 | INTL | Global Markets Wrap (${s.reason})`);
      continue;
    }
    out(`    ${s.slot} | ${s.badges.join(", ") || "-"} | ${row(s.story)}`);
  }
  out("```");
  out("");
  out("Next International candidates:");
  out("```");
  for (const s of intl.slice(0, 10)) out(row(s));
  out("```");
  out("Next Middle East candidates:");
  out("```");
  for (const s of me.slice(0, 10)) out(row(s));
  out("```");

  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (summary) appendFileSync(summary, lines.join("\n") + "\n");
}

main()
  .then(() => process.exit(0))
  .catch((err: unknown) => {
    console.error(err);
    process.exit(1);
  });

// TEMPORARY read-only diagnostic (branch feat/front-page-v2-diag, never merged):
// which photo pools exist and how many cards have a stored cover.
void (async () => {
  const { getDb } = await import("@/lib/db/client");
  const { sql } = await import("drizzle-orm");
  const db = getDb();
  if (!db) return;
  const sets = await db.execute(
    sql`select key, jsonb_array_length(photos) as n, updated_at from photo_sets where key like 'filler:%' order by key`,
  );
  console.log("\n== photo_sets filler pools ==");
  for (const r of sets as unknown as { key: string; n: number; updated_at: string }[])
    console.log(`${r.key}\t${r.n}\t${String(r.updated_at).slice(0, 19)}`);
  const cov = await db.execute(
    sql`select section, count(*) as total, count(cover_url) as with_image from clusters where status = 'published' and event_time > now() - interval '3 days' group by section order by section`,
  );
  console.log("\n== clusters last 3 days: stored cover by section ==");
  for (const r of cov as unknown as { section: string; total: number; with_image: number }[])
    console.log(`${r.section}\t${r.with_image}/${r.total}`);
})();
