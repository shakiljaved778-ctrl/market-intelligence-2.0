import { factsLines, type BriefFacts } from "./facts";

/**
 * Front page v2, Feature B accuracy rules (non-negotiable). PURE.
 * Every number in a brief must appear in the facts (source headlines and
 * summaries, or the stored market data); a brief that fails any check is not
 * published — the extractive summary is shown instead.
 */

export interface MizaanBriefBody {
  whatHappened: string;
  whyItMatters: string[];
  keyNumbers: { label: string; value: string }[];
  watchNext: string | null;
}

/** Numbers in a text, normalised: "1,250.50" → "1250.5", "3.0%" → "3". */
export function numbersIn(text: string): string[] {
  return (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => {
    const v = n.replace(/,/g, "");
    return v.includes(".")
      ? v.replace(/0+$/, "").replace(/\.$/, "")
      : String(Number(v));
  });
}

/**
 * Numbers the facts allow. A market move may be quoted to one decimal place
 * ("+2.37%" → "2.4" too), and the event date's day, month and year count.
 */
export function allowedNumbers(f: BriefFacts): Set<string> {
  const allowed = new Set(numbersIn(factsLines(f).join("\n")));
  for (const m of f.markets) {
    for (const v of [Math.abs(m.changePct), m.priceUsd])
      for (const dp of [0, 1, 2]) allowed.add(numbersIn(v.toFixed(dp))[0] ?? "");
  }
  const d = new Date(f.eventTime);
  if (Number.isFinite(d.getTime()))
    for (const v of [d.getUTCFullYear(), d.getUTCDate(), d.getUTCMonth() + 1])
      allowed.add(String(v));
  allowed.delete("");
  return allowed;
}

// Advice phrasing only: "QIA to buy a stake" or "the ECB held rates" is news.
const ADVICE =
  /\b((investors|you|readers) (should|must|may want to) (buy|sell|hold|invest|consider)|strong (buy|sell)|(buy|sell|hold) rating|overweight|underweight|we recommend|recommend (buying|selling)|target price|price target)\b/i;
const HYPE =
  /\b(stunning|massive|huge|skyrocket\w*|explod\w+|soar(ing|ed|s)?|plummet\w*|blockbuster|jaw-dropping|historic|unprecedented|bombshell|game[- ]changer|staggering)\b/i;
const UNATTRIBUTED =
  /\b(traders said|analysts (said|noted|say)|market participants|sources say|observers say|experts say)\b/i;

export function briefText(b: MizaanBriefBody): string {
  return [
    b.whatHappened,
    ...b.whyItMatters,
    ...b.keyNumbers.map((k) => `${k.label} ${k.value}`),
    b.watchNext ?? "",
  ].join("\n");
}

export function wordCount(b: MizaanBriefBody): number {
  return briefText(b).split(/\s+/).filter(Boolean).length;
}

export const BRIEF_WORDS = {
  min: 40,
  target: { min: 120, max: 200 },
  max: 220,
} as const;

/**
 * Numbers that are part of a name, not figures: "S&P 500", "FTSE 100",
 * "Nikkei 225", "Q3", "G20", "Series B" rounds stay; their digits are dropped
 * before the figure check.
 */
export function withoutNameNumbers(text: string): string {
  return text
    .replace(
      /\b(S&P|FTSE|Nikkei|Nasdaq|Stoxx|Euro Stoxx|Russell|DAX|CAC|ASX|Nifty|Sensex|MSCI [A-Z][a-z]+|Dow Jones|KOSPI)\s?\d+\b/g,
      "$1",
    )
    .replace(/\b([QH][1-4]|G\d{1,2}|FY\d{2,4}|COP\d{2})\b/g, "");
}

const STOP = new Set(
  "about above after again against also among and another any are around back been before being between both but came come could does doing down during each even every from further have having here into just like made make many more most much must near never next only other over same should since some still such than that their them then there these they this those through under until upon very was were what when where which while with within without would year years your announced said says reported reports according".split(
    " ",
  ),
);

/** Content words ("regulatory", "frameworks"), cut to a 5-letter stem. */
function stems(text: string): string[] {
  return (text.toLowerCase().match(/[a-z][a-z'-]{3,}/g) ?? [])
    .filter((w) => !STOP.has(w))
    .map((w) => w.slice(0, 5));
}

/**
 * Sentences that state things the facts do not: under 60% of their content
 * words appear in the facts. Catches invented detail that carries no number
 * ("the gathering also featured discussions on technology adoption").
 */
export function unsupportedSentences(text: string, f: BriefFacts): string[] {
  const known = new Set(stems(factsLines(f).join("\n")));
  return text
    .split(/(?<=[.!?])\s+/)
    .map((x) => x.trim())
    .filter(Boolean)
    .filter((sentence) => {
      const words = stems(sentence);
      if (words.length < 3) return false;
      const hit = words.filter((w) => known.has(w)).length;
      return hit / words.length < 0.6;
    });
}

/** Problems with a brief (empty = publishable). */
export function briefProblems(b: MizaanBriefBody, f: BriefFacts): string[] {
  const problems: string[] = [];
  const allowed = allowedNumbers(f);
  const text = briefText(b);
  const unsupported = [
    ...new Set(numbersIn(withoutNameNumbers(text)).filter((n) => !allowed.has(n))),
  ];
  if (unsupported.length)
    problems.push(`numbers not in the facts: ${unsupported.join(", ")}`);
  if (ADVICE.test(text)) problems.push("investment-advice language");
  const hype = HYPE.exec(text);
  if (hype) problems.push(`hype word: ${hype[0]}`);
  const blob = factsLines(f).join("\n");
  const un = UNATTRIBUTED.exec(text);
  if (un && !new RegExp(un[0], "i").test(blob)) problems.push(`unattributed: ${un[0]}`);
  const invented = unsupportedSentences(
    [b.whatHappened, b.watchNext ?? ""].join(" "),
    f,
  );
  if (invented.length) problems.push(`not in the facts: "${invented[0]}"`);
  if (b.whyItMatters.length < 2 || b.whyItMatters.length > 3)
    problems.push("why it matters needs 2–3 bullets");
  if (b.keyNumbers.length > 4) problems.push("at most 4 key numbers");
  const words = wordCount(b);
  if (words > BRIEF_WORDS.max) problems.push(`too long (${words} words)`);
  if (words < BRIEF_WORDS.min) problems.push(`too short (${words} words)`);
  return problems;
}
