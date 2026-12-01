import { groqDraft } from "@/lib/providers/groq";
import {
  DIFFER_HEADING,
  LENS_HEADING,
  verifyAnalysis,
  type AnalysisMarketRow,
  type AnalysisReport,
  type Conflict,
  type Lens,
  type ParsedAnalysis,
} from "@/lib/analysis/verify";

/**
 * Mizaan Edge analysis prompt (global repositioning §6.1). A NEW prompt next
 * to the brief and the Original, which stay unchanged. The model explains;
 * it never supplies a fact — every figure, name and event must come from the
 * reports or the market data, and lib/analysis/verify.ts checks that before
 * anything is published.
 */
export const ANALYSIS_FORMAT = "a1";

export interface AnalysisInput {
  lens: Lens;
  reports: AnalysisReport[];
  market: AnalysisMarketRow[];
  conflicts: Conflict[];
  /** ISO time the piece is written. */
  date: string;
}

export interface AnalysisDraft {
  status: "published" | "review";
  parsed: ParsedAnalysis | null;
  text: string;
  issues: string[];
  model: string;
}

function system(lens: Lens): string {
  const lensRule =
    lens === "gulf"
      ? `'## ${LENS_HEADING.gulf}': how this kind of event reaches the Gulf — through oil and gas revenue, currencies pegged to the US dollar, sovereign wealth funds, banks or regional stock markets — naming only the channels that apply (the Gulf states are oil and gas exporters: higher oil and gas prices raise their export revenue). State these as general mechanisms ("Gulf currencies are pegged to the dollar, so…"), never as new facts about this event, and add no figures beyond those given.`
      : `'## ${LENS_HEADING.global}': why investors outside the region should care — the link to global markets, energy, trade or capital flows that the reports establish, stated as general context, with no figures beyond those given.`;
  return [
    "You are a senior markets analyst at a global finance and investment news site with a Gulf edge.",
    "Write ONE original analysis of 350-550 words from the reports and market data given.",
    "Output format, exactly:",
    "line 1: '# ' and a factual, specific headline of at most 14 words in sentence case (capitalise only the first word and proper names; no clickbait, no question);",
    "then 'Takeaways:' and exactly three lines each starting '- ' (one sentence each);",
    "then these sections, each starting '## Heading' followed by one or two short paragraphs:",
    "'## What happened' (the facts, attributed to the outlets named);",
    "'## Why it matters' (the significance the reports establish);",
    lensRule,
    "'## What to watch next' (only dates, data releases, levels or next steps the reports or data themselves state; if they state none, say so in one sentence).",
    `When the user message lists sources that disagree, add '## ${DIFFER_HEADING}' stating each source's figure, attributed, and never pick one silently.`,
    "Accuracy rules, which outrank length and style: every name, number, date, quote and event must come from the reports or the market data.",
    "Use no number that is not given; never compute new figures, prices or percentages; give market values exactly as listed.",
    "A market value labelled 'via' a fund (e.g. 'Gold (via GLD ETF)') is that fund's share price, not the index level or the commodity price: call it the fund's price.",
    "When only one report is given, attribute every fact to it and do not imply wider coverage.",
    "Never invent quotes, people, deals, institutions or figures.",
    "Do NOT copy or closely paraphrase any report; write original prose. Never reuse eight or more consecutive words from a report.",
    "Describe what has happened or what a report says is scheduled; never forecast. Avoid 'will likely', 'is expected to', 'is set to', 'could', 'may' and similar unless a report says it, attributed.",
    "No investment advice, no buy/sell/hold language, no hype, no first person, no emojis.",
    "For Qatar, cover markets and the economy only: never mention Qatar's politics, government, ministers, officials, diplomacy, foreign relations, elections or geopolitics, and avoid political words (political, geopolitical, sanctions, summit, military).",
  ].join(" ");
}

function prompt(input: AnalysisInput): string {
  return [
    `Date: ${input.date.slice(0, 10)}`,
    "Reports (synthesise, do not copy):",
    ...input.reports.map(
      (r, i) =>
        `${i + 1}. ${r.title}${r.dek ? ` — ${r.dek}` : ""} (${r.source}, ${r.publishedAt.slice(0, 10)})`,
    ),
    input.market.length ? "Market data (stored values with source and time):" : "",
    ...input.market.map(
      (m) =>
        `- ${m.label}: ${m.value}${m.changePct !== null ? ` (${m.changePct >= 0 ? "+" : ""}${m.changePct.toFixed(2)}%)` : ""}${m.stamp ? ` [${m.stamp}]` : ""}`,
    ),
    input.conflicts.length ? "Sources that disagree (state each, attributed):" : "",
    ...input.conflicts.map(
      (c) => `- ${c.values.map((v) => `${v.source} says ${v.text}`).join("; ")}`,
    ),
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * Draft and verify one analysis. "published" only when every check passes
 * after at most one rewrite; otherwise "review" with the findings. Null when
 * Groq is unconfigured, out of allowance, or the reports are too few.
 */
export async function generateAnalysis(
  input: AnalysisInput,
): Promise<AnalysisDraft | null> {
  if (input.reports.length < 1) return null;
  const ctx = {
    lens: input.lens,
    reports: input.reports,
    market: input.market,
    date: input.date,
    conflicts: input.conflicts,
  };
  const draft = await groqDraft({
    system: system(input.lens),
    user: prompt(input),
    maxTokens: 4000,
    // Speculative sentences are removed at the end, but the model is asked to
    // rewrite them first, so a removal never breaks the structure.
    accept: (text) => {
      const v = verifyAnalysis(text, ctx);
      return [
        ...v.issues,
        ...v.dropped.map(
          (d) =>
            `speculative sentence to rewrite as fact or remove: "${d.slice(0, 120)}"`,
        ),
      ];
    },
  });
  if (!draft) return null;
  const v = verifyAnalysis(draft.text, ctx);
  return {
    status: v.issues.length === 0 ? "published" : "review",
    parsed: v.parsed,
    text: v.text,
    issues: v.issues,
    model: `${draft.model}#${ANALYSIS_FORMAT}`,
  };
}
