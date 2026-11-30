/**
 * Brand switch (pre-launch brief §8, 2026-11-27). The logo in use is "current"
 * (the geometric M). Proposals are shown at /brand-preview; adopting one is a
 * one-line change here once the owner chooses — nothing else to edit.
 *
 *   "current" — geometric capital M with the ◆ pivot (in use)
 *   "beam"    — proposal A: a level beam with the ◆ pivot, the M hanging beneath
 */
export type MarkId = "current" | "beam";

export const ACTIVE_MARK: MarkId = "current";

/**
 * Tagline options for the global repositioning (owner brief, 2026-11-30;
 * docs/repositioning/POSITIONING.md), shown at /brand-preview for the owner to
 * choose. None says the rankings are AI: they are computed (CLAUDE.md).
 */
export const TAGLINE_OPTIONS: readonly string[] = [
  "Global markets. Gulf edge.",
  "Global markets. Gulf edge. Sourced AI analysis.",
  "World markets, weighed for the Gulf.",
  "What moved markets, and what it means for the Gulf.",
  "Global finance, in balance.",
];

/**
 * The tagline in use. Null until the owner picks one of TAGLINE_OPTIONS: no
 * tagline is shown on the site meanwhile (never a placeholder).
 */
export const ACTIVE_TAGLINE: string | null = null;
