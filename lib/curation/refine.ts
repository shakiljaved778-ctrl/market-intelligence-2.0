import { classify } from "@/lib/curation/classify";

/**
 * v3 Phase 3 (L4, `contentV3`): a story's topics, worked out again at read
 * time from its MAIN report only, with two rules on top. PURE and
 * deterministic; no model.
 *
 * Why: the cluster job stores the union of every member's topics, so a
 * regulator's enforcement notice grouped with a same-ticker earnings filing
 * read as "Earnings" (SEC v Morgan Stanley, 3 Dec 2026), and a keyword in a
 * summary was enough for "energy" (an Australian politics story in the
 * Energy & Commodities rail).
 *
 *  1. Enforcement wins over earnings: a regulator source, or a headline that
 *     says a party was charged, settled, fined, sued or barred, is
 *     "regulation" and never "earnings" — unless the headline itself is about
 *     results.
 *  2. Energy needs the headline: the topic is kept only when the headline
 *     names oil, gas or another energy term, not just the summary.
 */
export const ENFORCEMENT_RE =
  /\b(charge[sd]?|charging|settle[sd]?|settlement|fine[sd]?|penalt(y|ies)|sues|sued|lawsuit|complaint against|bars?|barred|cease[- ]and[- ]desist|indict(ed|ment)?|enforcement action|sanction(s|ed)?)\b/i;

/** Headlines that are about results themselves (rule 1 keeps "earnings" for these). */
export const RESULTS_RE =
  /\b(earnings|quarterly results|results|profit|revenue|eps|guidance|q[1-4]\b|first[- ]quarter|second[- ]quarter|third[- ]quarter|fourth[- ]quarter|full[- ]year)\b/i;

/**
 * Results headlines the topic keywords miss: the SEC 8-K item 2.02 title, and
 * a quarter's profit or loss stated as a move.
 */
export const RESULTS_HEADLINE_RE =
  /\b(results of operations|quarterly (loss|profit|results)|swings? to (a )?(quarterly )?(loss|profit)|net (income|loss))\b/i;

/** A central bank's rate decision in words the topic keywords miss. */
export const RATE_DECISION_RE =
  /\b(cuts?|raises?|hikes?|holds?|keeps?|lowers?|leaves?)\b[^.]{0,30}\b(interest )?rates?\b/i;
const CENTRAL_BANK_RE =
  /\b(federal reserve|fed|ecb|european central bank|bank of england|boe|bank of japan|boj|central bank|rbi|pboc|sama|cbuae)\b/i;

export interface RefineInput {
  /** The main report's own headline (stored untouched). */
  headline: string;
  dek: string | null;
  /** Tier of the main report's source ("regulator", "primary", "wire", "outlet"). */
  sourceTier: string | null;
}

export function refineTopics(input: RefineInput): string[] {
  const topics = new Set(classify(input.headline, input.dek).topics);
  const headlineOnly = new Set(classify(input.headline, null).topics);

  const enforcement =
    ENFORCEMENT_RE.test(input.headline) ||
    (input.sourceTier === "regulator" && !RESULTS_RE.test(input.headline));
  if (enforcement && !RESULTS_RE.test(input.headline)) {
    topics.delete("earnings");
    topics.add("regulation");
  } else if (input.sourceTier === "regulator") {
    topics.add("regulation");
  }

  if (!enforcement && RESULTS_HEADLINE_RE.test(input.headline)) topics.add("earnings");
  if (CENTRAL_BANK_RE.test(input.headline) && RATE_DECISION_RE.test(input.headline))
    topics.add("monetary_policy");

  if (topics.has("energy") && !headlineOnly.has("energy")) topics.delete("energy");
  return [...topics];
}
