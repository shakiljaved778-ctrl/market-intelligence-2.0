/**
 * QA (global repositioning Phase 7, brief §9.5): write up to five sample
 * Mizaan Edge analysis pieces from the live wire and print each one with its
 * verification result and a trace of every number to the report or market
 * value it came from. READ-ONLY: it reads the stored wire and market values
 * and calls Groq; it never writes to the database.
 *
 *   pnpm tsx scripts/qa-analysis-samples.ts
 *
 * Run 2 (2026-12-01): after the single-source fallback and headline check.
 * Run 3 (2026-12-01): after the quote, hedge and name refinements.
 * Run 4 (2026-12-01): rewrite-before-drop, data-source names, dates.
 * Run 5 (2026-12-01): direction-explicit market labels, stricter hedges.
 */
import { dbReadWire } from "@/lib/db/queries/wire";
import { pickAnalysisStory, marketFor } from "@/lib/jobs/analysis";
import { sourceConflicts, verifyAnalysis } from "@/lib/analysis/verify";
import { generateAnalysis } from "@/lib/providers/groq-analysis";
import type { Lens } from "@/lib/analysis/verify";

const SAMPLES = Number(process.env.QA_SAMPLES ?? 5);

function numbers(text: string): string[] {
  return [...new Set(text.match(/\d[\d,]*(?:\.\d+)?/g) ?? [])];
}

async function main() {
  const now = Date.now();
  const rows = await dbReadWire(2);
  console.log(`[qa] wire rows read: ${rows.length}`);
  const analysed = new Set<string>();
  let lastLens: Lens | null = null;
  let published = 0;
  for (let i = 0; i < SAMPLES; i++) {
    const pick = pickAnalysisStory(rows, { now, analysed, lastLens });
    if (!pick) {
      console.log("[qa] no further eligible story");
      break;
    }
    analysed.add(pick.row.slug);
    lastLens = pick.lens;
    const market = await marketFor(pick);
    const conflicts = sourceConflicts(pick.reports);
    const date = new Date(now).toISOString();
    const draft = await generateAnalysis({
      lens: pick.lens,
      reports: pick.reports,
      market: market.rows,
      conflicts,
      date,
    });
    console.log(
      `\n===== SAMPLE ${i + 1}: /news/${pick.row.slug} (${pick.section}, ${pick.lens} lens)`,
    );
    console.log(`reports: ${pick.reports.map((r) => r.source).join(", ")}`);
    console.log(
      `market: ${market.rows.map((m) => `${m.label} ${m.value}`).join("; ") || "none"}`,
    );
    console.log(`conflicts: ${conflicts.length ? JSON.stringify(conflicts) : "none"}`);
    if (!draft) {
      console.log("RESULT: no draft (Groq unavailable or out of allowance)");
      continue;
    }
    const v = verifyAnalysis(draft.text, {
      lens: pick.lens,
      reports: pick.reports,
      market: market.rows,
      date,
      conflicts,
    });
    if (draft.status === "published") published += 1;
    console.log(`RESULT: ${draft.status} · model ${draft.model}`);
    console.log(`issues: ${draft.issues.length ? draft.issues.join(" | ") : "none"}`);
    console.log(`sections: ${Object.keys(v.parsed?.sections ?? {}).join(", ")}`);
    const sources = [
      ...pick.reports.map((r, k) => ({
        id: `report ${k + 1} (${r.source})`,
        text: `${r.title} ${r.dek ?? ""} ${r.publishedAt.slice(0, 10)}`,
      })),
      ...market.rows.map((m) => ({
        id: `market ${m.label}`,
        text: `${m.value} ${m.change ?? ""} ${m.changePct?.toFixed(2) ?? ""} ${m.stamp ?? ""}`,
      })),
      { id: "date", text: date.slice(0, 10) },
    ];
    for (const n of numbers(draft.text)) {
      const plain = n.replace(/,/g, "");
      const hit = sources.find((s) => s.text.replace(/,/g, "").includes(plain));
      console.log(`  number ${n} -> ${hit ? hit.id : "NOT FOUND"}`);
    }
    console.log("----- text");
    console.log(draft.text);
  }
  console.log(`\n[qa] done: ${published} of the samples passed verification`);
  process.exit(0);
}

main().catch((err) => {
  console.error("[qa] failed:", err);
  process.exit(1);
});
