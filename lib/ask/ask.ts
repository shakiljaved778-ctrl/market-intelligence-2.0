/**
 * Ask Mizaan (Mizaan 2.0 §8.4) — the deterministic parts. PURE.
 *
 * Owner decisions: "Ask Mizaan" is built as UI only, behind
 * NEXT_PUBLIC_FLAG_M2_ASK, until its design and cost are approved; and no
 * model is called on page render (CLAUDE.md). So a question is answered with
 * the Mizaan stories that match it, each cited — retrieval only over Mizaan's
 * own stories — and personal investment advice is refused before anything
 * else happens.
 */
export const ASK_MAX_CHARS = 300;
export const ASK_FREE_PER_DAY = 5;
/** Questions a day on a plan with "ask.pro" (master prompt §8.4). */
export const ASK_PRO_PER_DAY = 30;

const ADVICE = [
  /\bshould\s+i\b/i,
  /\b(buy|sell|hold)\s+or\s+(buy|sell|hold)\b/i,
  /\bis\s+(it|this|now)\s+a\s+good\s+(time|buy|investment)\b/i,
  /\b(price\s+target|target\s+price)\b/i,
  /\bwill\s+.{1,40}\s+(go\s+up|go\s+down|rise|fall|crash|moon)\b/i,
  /\b(recommend|advise)\s+(me|us)\b/i,
  /\binvestment\s+advice\b/i,
  /\bmy\s+(portfolio|savings|retirement|pension)\b/i,
];

/** PURE: a request for a personal buy/sell/hold call or a forecast. */
export function isAdviceQuestion(q: string): boolean {
  return ADVICE.some((re) => re.test(q));
}

export interface AskStory {
  slug: string;
  title: string;
  dek: string | null;
  eventTime: string;
  sourceCount: number;
  tickers: string[];
  entities: string[];
}

const STOP = new Set(
  "the a an and or of to in on for with what why how is are was were did does do about this that it its from by at as be has have had will".split(
    " ",
  ),
);

export function terms(q: string): string[] {
  return [
    ...new Set(
      q
        .toLowerCase()
        .replace(/[^a-z0-9&\s-]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !STOP.has(w)),
    ),
  ];
}

/**
 * PURE: up to `n` stories that match the question, best first. A story tied
 * to the page's ticker or story is favoured; a story with no matching term
 * is never returned.
 */
export function retrieve(
  q: string,
  stories: readonly AskStory[],
  context: { ticker?: string; slug?: string } = {},
  n = 3,
): AskStory[] {
  const ts = terms(q);
  if (ts.length === 0) return [];
  const scored = stories.map((s) => {
    const hay =
      `${s.title} ${s.dek ?? ""} ${s.entities.join(" ")} ${s.tickers.join(" ")}`.toLowerCase();
    const hits = ts.filter((t) => hay.includes(t)).length;
    const ctx =
      (context.ticker && s.tickers.includes(context.ticker.toUpperCase()) ? 1 : 0) +
      (context.slug && s.slug === context.slug ? 1 : 0);
    return { s, hits, score: hits * 2 + ctx + Math.log1p(s.sourceCount) * 0.2 };
  });
  return scored
    .filter((x) => x.hits > 0)
    .sort(
      (a, b) =>
        b.score - a.score || Date.parse(b.s.eventTime) - Date.parse(a.s.eventTime),
    )
    .slice(0, n)
    .map((x) => x.s);
}
