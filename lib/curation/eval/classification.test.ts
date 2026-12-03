import { describe, expect, it } from "vitest";
import raw from "./classification.json";
import { refineTopics } from "@/lib/curation/refine";

/**
 * v3 Phase 3 classification eval (L4): runs every labelled case through the
 * read-time topic rules and reports accuracy and a per-topic confusion count.
 * Fails below TARGET. The cases are hand-labelled (see the JSON's comment).
 */
const TARGET = 0.95;

interface Case {
  id: string;
  headline: string;
  dek: string | null;
  tier: string | null;
  has: string[];
  not: string[];
}

describe("classification eval (v3 L4)", () => {
  it(`meets ${TARGET * 100}% on the labelled set`, () => {
    const cases = (raw as { cases: Case[] }).cases;
    const misses: string[] = [];
    const confusion = new Map<string, { missing: number; wrong: number }>();
    for (const c of cases) {
      const got = new Set(
        refineTopics({ headline: c.headline, dek: c.dek, sourceTier: c.tier }),
      );
      const missing = c.has.filter((t) => !got.has(t));
      const wrong = c.not.filter((t) => got.has(t));
      for (const t of missing) {
        const e = confusion.get(t) ?? { missing: 0, wrong: 0 };
        e.missing += 1;
        confusion.set(t, e);
      }
      for (const t of wrong) {
        const e = confusion.get(t) ?? { missing: 0, wrong: 0 };
        e.wrong += 1;
        confusion.set(t, e);
      }
      if (missing.length || wrong.length)
        misses.push(`${c.id}: missing [${missing}] wrong [${wrong}] got [${[...got]}]`);
    }
    const accuracy = (cases.length - misses.length) / cases.length;
    console.log(
      `classification eval: ${cases.length - misses.length}/${cases.length} = ${(accuracy * 100).toFixed(1)}%`,
    );
    for (const [t, e] of confusion)
      console.log(`  ${t}: missing ${e.missing}, wrongly added ${e.wrong}`);
    for (const m of misses) console.log(`  MISS ${m}`);
    expect(accuracy, misses.join("\n")).toBeGreaterThanOrEqual(TARGET);
  });
});
