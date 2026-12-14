/**
 * Front page v2, Phase 2 check: Mizaan Briefs for the top three Lead Stack
 * stories in the CURRENT production database, through the real Groq client
 * and the accuracy checks. READ-ONLY: nothing is stored (3 model calls).
 *
 *   POSTGRES_URL=… GROQ_API_KEY=… pnpm tsx scripts/frontpage-brief-samples.ts
 */
import { appendFileSync } from "node:fs";
import { factsFor } from "@/lib/brief/build-facts";
import { factsLines } from "@/lib/brief/facts";
import { generateMizaanBrief } from "@/lib/brief/mizaan-brief";
import { wordCount } from "@/lib/brief/validate";
import { computeStack } from "@/lib/ranking/stack";

const lines: string[] = [];
const out = (s = "") => {
  console.log(s);
  lines.push(s);
};

async function main(): Promise<void> {
  if (!process.env.POSTGRES_URL) throw new Error("POSTGRES_URL is not set");
  const stack = await computeStack();
  const stories = stack.slots
    .flatMap((s) => (s.kind === "story" && s.story.kind === "news" ? [s] : []))
    .slice(0, 3);
  out(`# Mizaan Brief samples — ${new Date().toISOString()}`);
  for (const slot of stories) {
    const facts = await factsFor(slot.story);
    const b = await generateMizaanBrief(facts);
    out("");
    out(
      `## Slot ${slot.slot} · ${slot.pool === "intl" ? "International" : "Middle East"} · ${slot.story.cluster.title}`,
    );
    out(
      `Facts given (${facts.sources.length} reports, ${facts.markets.length} market rows):`,
    );
    for (const l of factsLines(facts)) out(`> ${l}`);
    out("");
    out(
      `**${b.kind === "ai" ? `AI-assisted summary (${b.model}, ${wordCount(b)} words)` : "Extractive summary (AI draft not used)"}**`,
    );
    if (b.issues.length) out(`Not used because: ${b.issues.join("; ")}`);
    out(`**What happened:** ${b.whatHappened}`);
    if (b.whyItMatters.length) {
      out("**Why it matters:**");
      for (const w of b.whyItMatters) out(`- ${w}`);
    }
    if (b.keyNumbers.length)
      out(
        `**Key numbers:** ${b.keyNumbers.map((k) => `${k.label}: ${k.value}`).join(" · ")}`,
      );
    if (b.watchNext) out(`**What to watch next:** ${b.watchNext}`);
    out(`**Sources:** ${b.sources.map((s) => `${s.name} (${s.url})`).join("; ")}`);
  }
  const summary = process.env.GITHUB_STEP_SUMMARY;
  if (summary) appendFileSync(summary, lines.join("\n") + "\n");
}

main()
  .then(() => process.exit(0))
  .catch((err: unknown) => {
    console.error(err);
    process.exit(1);
  });
