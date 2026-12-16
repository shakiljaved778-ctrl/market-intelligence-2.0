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

void main;
Promise.resolve()
  .then(() => undefined)
  .catch((err: unknown) => {
    console.error(err);
    process.exit(1);
  });

// TEMPORARY read-only diagnostic (branch feat/front-page-v2-diag, never merged):
// what images the read path gives the homepage stories.
void (async () => {
  process.env.NEXT_PUBLIC_FLAG_M2_WS4 = "1";
  const { readWire } = await import("@/lib/news/read");
  const t0 = Date.now();
  const wire = await readWire();
  console.log(`\n== readWire: ${wire.length} stories in ${Date.now() - t0} ms ==`);
  for (const c of wire.slice(0, 40))
    console.log(`${c.imageKind ?? "-"}\t${c.section}\t${c.region}\t${(c.imageUrl ?? "").slice(0, 50)}\t${c.title.slice(0, 60)}`);
  process.exit(0);
})();
