/**
 * Front page v2, Phase 1 check: the Lead Stack the engine would choose from
 * the CURRENT production database, with every score and region label.
 * READ-ONLY: no database writes, no cache writes, no model or vendor calls.
 *
 *   POSTGRES_URL=… pnpm tsx scripts/frontpage-preview.ts
 */
import { appendFileSync } from "node:fs";
import { loadSources } from "@/lib/curation/config";
import { isFinancialSection } from "@/lib/curation/section";
import { readWire } from "@/lib/news/read";
import { financialLeadPicks } from "@/lib/ranking/financial-lead";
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

  // Financial lead rule (owner, 2026-12-17): the stories that would open the
  // live homepage (lib/ranking/financial-lead.ts).
  const wire = (await readWire()).filter((c) => isFinancialSection(c.section));
  const kinds = Object.fromEntries(
    loadSources().map((s) => [s.id, s.tier ?? "outlet"]),
  );
  const lead = financialLeadPicks(wire, { now, sourceKinds: kinds });
  out("");
  out(`Financial lead (homepage opening stories): ${lead.length}`);
  out("```");
  for (const p of lead)
    out(
      `${p.score.toFixed(1).padStart(6)} | ${p.label.padEnd(22)} | ${String(Math.round((now - Date.parse(p.cluster.eventTime)) / 360_000) / 10).padStart(5)} h | ${p.cluster.sourceCount} src | ${p.cluster.title}`,
    );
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
