import EDITORIAL from "@/config/m2-editorial.json";

/**
 * Story tiers and claim support (Mizaan 2.0, master prompt 5.7 and 5.9). PURE.
 *
 *   Tier 1 synthesis — 3+ sources: the full AI article.
 *   Tier 2 brief     — 2 sources, or 1 source with materiality ≥ 40: the lead
 *                      and the sourced details only (no "Background" or "What
 *                      to watch" context), at most ~200 words.
 *   Tier 3 wire line — 1 source with materiality < 40: headline, summary and
 *                      the source link; no AI text.
 *
 * Claim support: a sentence that states a figure none of the sources (or the
 * stored data quoted beside it) contains is removed.
 */
export type Tier = 1 | 2 | 3;

export function storyTier(sourceCount: number, materialityScore: number): Tier {
  if (sourceCount >= EDITORIAL.tier1MinSources) return 1;
  if (sourceCount >= 2 || materialityScore >= EDITORIAL.tier2MinMateriality) return 2;
  return 3;
}

export const TIER2_MAX_WORDS = 200;

/** Sections that add context beyond the sources (dropped in Tier 2). */
const CONTEXT_HEADINGS = /^##\s*(background|what to watch|context|why it matters)/i;

/** A figure as written: 3.5%, $346.38, 1,200, 2026 … normalised to digits. */
const FIGURE = /\$?\d[\d,]*(?:\.\d+)?%?/g;
const norm = (f: string) => f.replace(/[$,%]/g, "").replace(/\.0+$/, "");

function figuresIn(text: string): string[] {
  return (text.match(FIGURE) ?? []).map(norm).filter((f) => f.length > 0);
}

/** Remove sentences whose figures appear in none of the sources or data. */
export function supportedOnly(
  md: string,
  supportTexts: readonly string[],
): { md: string; removed: string[] } {
  const known = new Set(supportTexts.flatMap(figuresIn));
  const removed: string[] = [];
  const out = md.split("\n").map((line) => {
    if (/^\s*#/.test(line) || line.trim() === "") return line;
    const lead = /^(\s*(?:[-*]|\d+\.)\s+)/.exec(line)?.[1] ?? "";
    const parts = line
      .slice(lead.length)
      .split(/(?<=[.!?])\s+(?=[A-Z"“‘(])/)
      .filter((s) => {
        const figs = figuresIn(s).filter((f) => !/^(19|20)\d\d$/.test(f)); // years
        const ok = figs.every((f) => known.has(f));
        if (!ok) removed.push(s.trim());
        return ok;
      });
    return parts.length > 0 ? lead + parts.join(" ") : null;
  });
  return {
    md: out
      .filter((l): l is string => l !== null)
      .join("\n")
      .replace(/\n{3,}/g, "\n\n"),
    removed,
  };
}

/** Tier 2: drop the context sections and cap the length at sentence ends. */
export function tier2Body(md: string, maxWords = TIER2_MAX_WORDS): string {
  const kept: string[] = [];
  let skipping = false;
  for (const line of md.split("\n")) {
    if (/^##\s/.test(line)) skipping = CONTEXT_HEADINGS.test(line);
    if (!skipping) kept.push(line);
  }
  const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
  const out: string[] = [];
  let n = 0;
  for (const line of kept) {
    if (/^\s*#/.test(line) || line.trim() === "") {
      out.push(line);
      continue;
    }
    const sentences = line.split(/(?<=[.!?])\s+(?=[A-Z"“‘(])/);
    const taken: string[] = [];
    for (const s of sentences) {
      if (n + words(s) > maxWords) break;
      taken.push(s);
      n += words(s);
    }
    if (taken.length > 0) out.push(taken.join(" "));
    if (n >= maxWords) break;
  }
  return out
    .join("\n")
    .replace(/\n#+[^\n]*\n*$/, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
