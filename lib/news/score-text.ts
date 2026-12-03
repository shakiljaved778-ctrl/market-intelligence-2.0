import { RECENCY_HALF_LIFE_H, type ImportanceBreakdown } from "@/lib/curation/rank";

/**
 * v3 L6 (`trustV3`): the importance score explained in one line, from the
 * breakdown that produced it (lib/curation/rank.ts explainImportance). PURE.
 * Names only the factors the score really uses — nothing about readers or
 * relevance, which it does not measure.
 */
const NAMES = {
  sources: "independent sources",
  tier: "source authority",
  market: "market move",
  primary: "primary source",
} as const;

export function importanceSummary(b: ImportanceBreakdown, sourceCount: number): string {
  const parts = b.factors.map((f) => {
    const pts = `${f.points.toFixed(0)}/${Math.round(f.weight * 100)}`;
    if (f.id === "sources")
      return `${NAMES.sources} ${pts} (${sourceCount} ${sourceCount === 1 ? "source" : "sources"})`;
    if (f.id === "market")
      return `${NAMES.market} ${pts}${b.maxMovePct > 0 ? ` (${b.maxMovePct.toFixed(1)}%)` : ""}`;
    return `${NAMES[f.id]} ${pts}`;
  });
  return (
    `Importance ${b.total}/100. Scored on ${parts.join(", ")}; ` +
    `× ${b.recency.toFixed(2)} for freshness (halves every ${RECENCY_HALF_LIFE_H} hours). ` +
    "Computed by fixed rules, not chosen by an editor or a model."
  );
}

/** The generic explanation, for a score without a breakdown. */
export const IMPORTANCE_GENERIC =
  "Importance score (0–100), computed by fixed rules from the number of independent sources, source authority, the largest move among the story's instruments, whether a primary source is present, and freshness. Not chosen by an editor or a model.";
