import { checkExclusion } from "@/lib/curation/exclusions";
import { cleanText } from "@/lib/curation/normalize";

/**
 * Headline rule (owner decision, 2026-12-01 — "keep the headlines crisp and
 * short", applies site-wide and to everything new):
 *
 *  - a displayed headline is at most HEADLINE_MAX_WORDS words and
 *    HEADLINE_MAX_CHARS characters;
 *  - the line under a headline never repeats it.
 *
 * The source's own headline is stored untouched. A longer one is shown as its
 * AI-written short form (lib/providers/groq-headline.ts, made in the cluster
 * job and checked here against the source), or — until that exists, or if it
 * fails the check — as a trimmed form of the source headline. PURE throughout.
 */
export const HEADLINE_MAX_WORDS = 12;
export const HEADLINE_MAX_CHARS = 80;
/** The AI is asked for fewer, so its headline sits well inside the limit. */
export const SHORT_HEADLINE_TARGET_WORDS = 10;

const words = (s: string) => s.split(/\s+/).filter(Boolean);

const MONTHS =
  "January|February|March|April|May|June|July|August|September|October|November|December";

/** Trademark marks and doubled spaces add length and nothing else. */
export function cleanHeadline(s: string): string {
  return s
    .replace(/[®™©]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** True when a headline meets the rule. */
export function withinHeadlineLimit(s: string): boolean {
  const t = cleanHeadline(s);
  return words(t).length <= HEADLINE_MAX_WORDS && t.length <= HEADLINE_MAX_CHARS;
}

/** Words that may not end a trimmed headline ("…transfer funds through the"). */
const DANGLING = new Set(
  "a an the of to for and or but in on at by with from as that which who into than via its their".split(
    " ",
  ),
);

/**
 * PURE: the source headline cut to the rule without the AI. First at a natural
 * break (a comma clause, a dash, a colon) when what is left still says
 * something (5+ words); otherwise at the word limit, never ending on a
 * connecting word, with an ellipsis to show it was cut.
 */
export function trimHeadline(raw: string): string {
  const full = cleanHeadline(raw);
  if (withinHeadlineLimit(full)) return full;
  // First drop what adds length but no meaning: a bracketed acronym after its
  // spelled-out name ("Variable Rate Repo (VRR)") and the year after a date.
  const t = full
    .replace(/\s*\((?:[A-Z][A-Za-z0-9&-]{1,7})\)/g, "")
    .replace(new RegExp(`\\b((?:${MONTHS})\\s+\\d{1,2}),\\s*\\d{4}\\b`, "gi"), "$1");
  if (withinHeadlineLimit(t)) return t;
  for (const sep of [" — ", " – ", " - ", ": ", "; "]) {
    const i = t.indexOf(sep);
    if (i <= 0) continue;
    const head = t.slice(0, i).trim();
    if (words(head).length >= 5 && withinHeadlineLimit(head)) return head;
  }
  // A comma only where a new clause starts (", the …", ", which …"), never
  // inside a list: "FIFA U-17 World Cup: Japan, Serbia, Mali and Senegal…"
  // was cut to "…: Japan" (live, 2026-12-02).
  for (const m of t.matchAll(
    /, (?=(?:the|a|an|which|who|as|after|while|with|amid|including|following|despite|but|according|its|their)\s)/gi,
  )) {
    const head = t.slice(0, m.index).trim();
    if (words(head).length >= 5 && withinHeadlineLimit(head)) return head;
  }
  const out: string[] = [];
  for (const w of words(t)) {
    const next = [...out, w].join(" ");
    if (out.length + 1 > HEADLINE_MAX_WORDS - 1 || next.length > HEADLINE_MAX_CHARS - 1)
      break;
    out.push(w);
  }
  while (
    out.length > 3 &&
    DANGLING.has(out[out.length - 1]!.toLowerCase().replace(/[^a-z]/g, ""))
  )
    out.pop();
  return `${out.join(" ").replace(/[,;:–—-]+$/, "")}…`;
}

const norm = (s: string) =>
  cleanHeadline(s)
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * PURE: true when a summary line only repeats the headline (government feeds
 * often send the title as the description): the same text, one inside the
 * other, or the same words.
 */
export function dekRepeatsHeadline(headline: string, dek: string | null): boolean {
  if (!dek) return false;
  const h = norm(headline);
  const d = norm(dek);
  if (!h || !d) return false;
  if (h === d || d.startsWith(h) || h.startsWith(d)) return true;
  if (d.includes(h) && h.length >= 30) return true;
  const hw = new Set(h.split(" "));
  const dw = new Set(d.split(" "));
  const shared = [...hw].filter((w) => dw.has(w)).length;
  return shared / Math.max(hw.size, dw.size) >= 0.8;
}

/**
 * Names a short headline may use for a longer name in its source. Any other
 * capitalised word, and every number, must appear in the source itself.
 */
const ALIASES: Record<string, string[]> = {
  fed: ["federal reserve", "fomc", "fed"],
  us: ["u.s.", "united states", "us ", "american"],
  "u.s.": ["u.s.", "united states", "us ", "american"],
  uk: ["united kingdom", "u.k.", "britain", "british", "uk "],
  eu: ["european union", "eu "],
  ecb: ["european central bank", "ecb"],
  boe: ["bank of england"],
  sec: ["securities and exchange commission", "sec "],
  imf: ["international monetary fund", "imf"],
  cbo: ["congressional budget office", "cbo"],
  ipo: ["initial public offering", "ipo", "public offering", "registration"],
  gdp: ["gross domestic product", "gdp"],
  ceo: ["chief executive", "ceo"],
  cfo: ["chief financial", "cfo"],
  ai: ["artificial intelligence", "ai "],
};

/** Words whose meaning a rewrite must not invent (direction, size, outcome). */
const FACT_WORDS =
  /^(rise|rises|rose|risen|gain|gains|gained|jump|jumps|jumped|surge|surges|surged|climb|climbs|climbed|soar|soars|soared|rally|rallies|rallied|fall|falls|fell|fallen|drop|drops|dropped|slump|slumps|slumped|plunge|plunges|plunged|sink|sinks|sank|cut|cuts|hike|hikes|hiked|raise|raises|raised|lower|lowers|lowered|record|beat|beats|miss|misses|missed|loss|losses|profit|profits|bankrupt|bankruptcy|fraud|ban|bans|banned|sues|sued|fine|fined|fines|approve|approves|approved|reject|rejects|rejected|halt|halts|halted|delay|delays|delayed)$/;

/**
 * Words that say an event is reported, expected or feared rather than done
 * (upgrade brief A7, 2 Jan 2027: "Oil rises 4 percent amid reports of
 * potential new US strikes on Iran" was shortened to "…amid US strikes on
 * Iran", turning a report into a fact). A short form must keep one.
 */
const HEDGE_RE =
  /\b(reports?|reported|reportedly|potential|possible|possibly|may|might|could|likely|expected|expects?|plans?|planned|proposed|proposal|considering|considers|weighs|mulls|fears?|threat|threatens|rumou?rs?|talks|set to|seeks?|eyes|prospect)\b/i;

/** "November 27" or "27 November" in a headline. */
const DATE_RE = new RegExp(
  `\\b(?:(?:${MONTHS})\\s+\\d{1,2}|\\d{1,2}\\s+(?:${MONTHS}))\\b`,
  "i",
);
/** A money amount: "$4.5 billion", "₹33,000 crore", "QAR 2bn". */
const AMOUNT_RE = /(?:[$€£¥₹]|\b(?:USD|QAR|SAR|AED|EUR|GBP|Rs\.?)\s?)(\d[\d,.]*)/;

/** Words that sentence case never capitalises mid-headline. */
const COMMON_WORDS = new Set(
  "a an the of in on at by for to from with and or but as into over after before amid named names name reach reaches reached announce announces announced unveil unveils unveiled complete completes completed close closes closed launch launches launched say says said hold holds held win wins won become becomes became join joins joined report reports reported".split(
    " ",
  ),
);

function stem(w: string): string {
  return w.replace(/(ies|es|s|ed|ing)$/, "").slice(0, 5);
}

/**
 * PURE: what is wrong with an AI short headline, given its source (headline +
 * summary). Empty means it may be shown. It must meet the length rule, stay
 * one line, add no name, number, quote or outcome the source does not state,
 * and pass the editorial exclusions.
 */
export function shortHeadlineIssues(
  short: string,
  source: { title: string; dek?: string | null },
): string[] {
  const issues: string[] = [];
  const s = cleanHeadline(short).replace(/^["'“]|["'”]$/g, "");
  const src = ` ${cleanHeadline(cleanText(`${source.title} ${source.dek ?? ""}`)).toLowerCase()} `;
  if (!s) return ["empty headline"];
  if (/\n/.test(short)) issues.push("more than one line");
  if (words(s).length > HEADLINE_MAX_WORDS)
    issues.push(`${words(s).length} words (at most ${HEADLINE_MAX_WORDS})`);
  if (s.length > HEADLINE_MAX_CHARS)
    issues.push(`${s.length} characters (at most ${HEADLINE_MAX_CHARS})`);
  if (/[!?]/.test(s)) issues.push("question or exclamation mark");
  if (/["“”]/.test(s) && !/["“”]/.test(source.title)) issues.push("adds a quote");
  for (const n of s.match(/\d[\d,.]*%?/g) ?? []) {
    const bare = n.replace(/[.,]$/, "");
    if (!src.includes(bare.toLowerCase()))
      issues.push(`number "${bare}" is not in the source`);
  }
  const tokens = s.split(/\s+/);
  tokens.forEach((tok, i) => {
    const w = tok.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9.]+$/g, "").replace(/\.$/, "");
    if (!w) return;
    const lower = w.toLowerCase();
    const alias = ALIASES[lower];
    if (alias) {
      if (!alias.some((a) => src.includes(a)))
        issues.push(`"${w}" is not in the source`);
      return;
    }
    // Capitalised words after the first are names: they must be in the source.
    if (i > 0 && /^[A-Z]/.test(w) && !src.includes(lower.replace(/'s$/, "")))
      issues.push(`name "${w}" is not in the source`);
    if (FACT_WORDS.test(lower) && !src.includes(stem(lower)))
      issues.push(`"${w}" is not stated in the source`);
  });
  // Keep what tells similar stories apart (QA run 2026-12-01: two RBI auctions
  // on different days became the same headline): the source headline's date
  // and its amount.
  const title = cleanText(source.title);
  if (HEDGE_RE.test(title) && !HEDGE_RE.test(s))
    issues.push("drops a word saying the event is reported or expected");
  const date = DATE_RE.exec(title);
  if (date && !new RegExp(date[0].replace(/\s+/g, "\\s+"), "i").test(s))
    issues.push(`keep the date "${date[0]}"`);
  const amount = AMOUNT_RE.exec(title)?.[1]?.replace(/[.,]$/, "");
  if (amount && !s.includes(amount)) issues.push(`keep the amount (${amount})`);
  // Sentence case: common words are never capitalised after the first word
  // ("QNB Group Named Best Private Bank…", QA run 2026-12-01).
  const titleCased = tokens
    .slice(1)
    .filter((t) => COMMON_WORDS.has(t.toLowerCase()) && /^[A-Z]/.test(t));
  if (titleCased.length > 0)
    issues.push(`use sentence case ("${titleCased.slice(0, 3).join('", "')}")`);
  if (checkExclusion({ texts: [s] }).excluded) issues.push("excluded topic");
  return [...new Set(issues)];
}

/**
 * PURE: the headline to show for a story. The stored AI short form when it was
 * made from the current source headline and still passes the checks; the
 * source headline when it is already within the rule; else the trimmed form.
 */
export function displayHeadline(
  title: string,
  short?: { text: string | null; madeFor: string | null } | null,
  dek?: string | null,
): string {
  const source = cleanHeadline(title);
  if (withinHeadlineLimit(source)) return source;
  if (
    short?.text &&
    short.madeFor === title &&
    shortHeadlineIssues(short.text, { title, dek }).length === 0
  )
    return cleanHeadline(short.text);
  return trimHeadline(source);
}
