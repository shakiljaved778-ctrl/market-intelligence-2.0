/**
 * Front page enhancement 4.3 (m3Brand): the line under a headline, and the
 * fix for headlines published in full capitals. PURE — no I/O, no model.
 *
 * A sub-headline is 12 to 24 words, adds the number, cause or consequence,
 * and never repeats the headline. It is taken from the first of these that
 * exists (no new AI calls, no prompt changes):
 *   1. the first sentence of the story's stored AI brief, after the current
 *      validator (lib/news/ai-validator.ts) has removed anything it rejects;
 *   2. the source's own summary, with any agency dateline removed;
 *   3. a computed line from stored data — the move of a share the headline
 *      names, with its date;
 *   4. nothing. Never filler.
 */
import { validateAiText } from "./ai-validator";
import { dekRepeatsHeadline } from "./headline";
import { stripDateline } from "@/lib/curation/normalize";

export const SUBHEAD_MIN_WORDS = 12;
export const SUBHEAD_MAX_WORDS = 24;

export type SubheadKind = "brief" | "summary" | "data";

export interface Subheadline {
  text: string;
  kind: SubheadKind;
}

/** A stored move of a share the headline names (option 3). */
export interface SubheadMove {
  name: string;
  symbol: string;
  changePct: number;
  price: number | null;
  currency: string | null;
  /** ISO time the value refers to. */
  asOf: string;
}

export interface SubheadInput {
  /** The headline readers see. */
  title: string;
  /** The source's own headline, when different. */
  sourceTitle?: string | null;
  /** Stored AI brief markdown (null when the story has none). */
  briefMd?: string | null;
  /** Headlines and summaries of the story's reports — the validator's sources. */
  sourceTexts?: readonly string[];
  eventTime?: string | null;
  /** The source's own summary (already empty for headline-only feeds). */
  dek?: string | null;
  move?: SubheadMove | null;
}

function words(s: string): string[] {
  return s.trim().split(/\s+/).filter(Boolean);
}

/** Split text into sentences, keeping their punctuation. */
function sentences(p: string): string[] {
  return p
    .split(/(?<=[.!?])\s+(?=[A-Z"“‘(])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Strip markdown emphasis, links and list markers from one paragraph. */
function plain(md: string): string {
  return md
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]+/g, "")
    .replace(/^\s*(?:[-*]|\d+\.)\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Fit a sentence to 12–24 words: shorter is rejected; longer is cut at the
 * last clause break (comma, semicolon, dash) that leaves 12–24 words, or
 * else after 24 words with an ellipsis.
 */
export function fitSubheadline(sentence: string): string | null {
  const s = sentence.replace(/\s+/g, " ").trim();
  const w = words(s);
  if (w.length < SUBHEAD_MIN_WORDS) return null;
  if (w.length <= SUBHEAD_MAX_WORDS) return s;
  for (let i = SUBHEAD_MAX_WORDS; i >= SUBHEAD_MIN_WORDS; i--) {
    const word = w[i - 1]!;
    if (/[,;:]$/.test(word) || w[i] === "–" || w[i] === "—") {
      return `${w
        .slice(0, i)
        .join(" ")
        .replace(/[,;:]$/, "")}.`;
    }
  }
  return `${w
    .slice(0, SUBHEAD_MAX_WORDS)
    .join(" ")
    .replace(/[,;:.]$/, "")}…`;
}

function acceptable(text: string | null, input: SubheadInput): string | null {
  if (!text) return null;
  if (dekRepeatsHeadline(input.title, text)) return null;
  if (input.sourceTitle && dekRepeatsHeadline(input.sourceTitle, text)) return null;
  return text;
}

/** Option 1: the first sentence of the validated AI brief. */
function fromBrief(input: SubheadInput): string | null {
  if (!input.briefMd) return null;
  const { md } = validateAiText({
    md: input.briefMd,
    sourceTexts: input.sourceTexts ?? [],
    eventTime: input.eventTime ?? null,
  });
  const para = md
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .find((p) => p !== "" && !p.startsWith("#") && !/^\s*(?:[-*]|\d+\.)\s/.test(p));
  if (!para) return null;
  // A brief that opens with a label ("Why it matters: …") loses the label.
  const first = sentences(plain(para))[0]?.replace(
    /^[A-Z][A-Za-z' ]{2,30}:\s+(?=[A-Z])/,
    "",
  );
  return first ? acceptable(fitSubheadline(first), input) : null;
}

/** Option 2: the source's summary without its dateline. */
function fromSummary(input: SubheadInput): string | null {
  if (!input.dek) return null;
  const clean = stripDateline(input.dek).replace(/\s+/g, " ").trim();
  if (!clean) return null;
  const first = sentences(clean)[0] ?? clean;
  return acceptable(fitSubheadline(first), input);
}

function shortDay(iso: string): string | null {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  return new Date(t).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** A short company name for a computed line ("Apple Inc." → "Apple",
 *  "JPMorgan Chase & Co." → "JPMorgan Chase"). */
export function shortCompanyName(name: string): string {
  let n = name.trim();
  for (let i = 0; i < 3; i++)
    n = n
      .replace(
        /,?\s+(&\s*Co\.?|Inc\.?|Incorporated|Corp(oration)?\.?|Co\.?|Company|Ltd\.?|Limited|plc|PLC|N\.V\.|S\.A\.|AG|SE|Holdings?|Group|Class [A-C])$/,
        "",
      )
      .replace(/\s*&$/, "")
      .trim();
  return n || name;
}

/** Option 3: a computed line from the stored move of a named share. */
export function moveLine(m: SubheadMove): string | null {
  if (!Number.isFinite(m.changePct) || Math.abs(m.changePct) < 0.05) return null;
  const day = shortDay(m.asOf);
  if (!day) return null;
  const dir = m.changePct > 0 ? "rose" : "fell";
  const pct = `${Math.abs(m.changePct).toFixed(2)}%`;
  const price =
    m.price != null && Number.isFinite(m.price)
      ? ` to ${m.currency === "USD" || !m.currency ? "$" : `${m.currency} `}${m.price.toFixed(2)}`
      : "";
  return `${m.name} (${m.symbol}) shares ${dir} ${pct}${price} in the latest stored session, as of ${day}, from Mizaan's market data.`;
}

export function subheadline(input: SubheadInput): Subheadline | null {
  const brief = fromBrief(input);
  if (brief) return { text: brief, kind: "brief" };
  const summary = fromSummary(input);
  if (summary) return { text: summary, kind: "summary" };
  const data = input.move ? acceptable(moveLine(input.move), input) : null;
  if (data && words(data).length >= SUBHEAD_MIN_WORDS)
    return { text: data, kind: "data" };
  return null;
}

/* ------------------------------------------------------------------------ */
/* Headlines in full capitals → sentence case (existing headline rule).     */
/* ------------------------------------------------------------------------ */

/** Abbreviations kept in capitals when a shouting headline is re-cased. */
const KEEP_UPPER = new Set([
  "US",
  "USA",
  "UK",
  "EU",
  "UAE",
  "GCC",
  "IPO",
  "IPOS",
  "CEO",
  "CFO",
  "GDP",
  "CPI",
  "AI",
  "ETF",
  "ETFS",
  "IMF",
  "ECB",
  "OPEC",
  "OPEC+",
  "SEC",
  "QNB",
  "QSE",
  "NYSE",
  "LNG",
  "ESG",
  "M&A",
  "S&P",
  "USD",
  "QAR",
  "SAR",
  "AED",
  "FX",
  "VC",
  "PE",
  "PMI",
  "Q1",
  "Q2",
  "Q3",
  "Q4",
  "H1",
  "H2",
  "FY",
  "BOE",
  "BOJ",
  "PBOC",
  "RBI",
  "IFC",
  "WTO",
  "OECD",
]);

/** True when a headline is written in full capitals (ignoring short words). */
export function isShouting(title: string): boolean {
  const letters = title.replace(/[^\p{L}]/gu, "");
  if (letters.length < 12) return false;
  const upper = letters.replace(/[^\p{Lu}]/gu, "").length;
  const ws = words(title).filter((w) => /\p{L}{3,}/u.test(w));
  return ws.length >= 3 && upper / letters.length >= 0.85;
}

/**
 * Re-case a headline written in full capitals. Words keep the casing they
 * have elsewhere in the story's own text (the summary or brief) when it shows
 * them capitalised mid-sentence; known abbreviations and the story's tickers
 * stay in capitals; everything else is lower case after the first word.
 */
export function sentenceCaseHeadline(
  title: string,
  context: readonly string[] = [],
  tickers: readonly string[] = [],
): string {
  if (!isShouting(title)) return title;
  const known = new Map<string, string>();
  for (const text of context) {
    for (const s of sentences(text)) {
      words(s)
        .slice(1)
        .forEach((w) => {
          const bare = w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}+&]+$/gu, "");
          if (/^\p{Lu}/u.test(bare)) known.set(bare.toUpperCase(), bare);
        });
    }
  }
  const tick = new Set(tickers.map((t) => t.toUpperCase()));
  let first = true;
  return title
    .split(/(\s+)/)
    .map((tok) => {
      if (/^\s+$/.test(tok) || tok === "") return tok;
      const m =
        /^([^\p{L}\p{N}]*)([\p{L}\p{N}][\p{L}\p{N}+&'’.-]*?)([^\p{L}\p{N}+&]*)$/u.exec(
          tok,
        );
      if (!m) return tok;
      const [, pre, core, post] = m as unknown as [string, string, string, string];
      const up = core.toUpperCase();
      let out: string;
      if (KEEP_UPPER.has(up) || tick.has(up) || /\d/.test(core)) out = up;
      else if (known.has(up)) out = known.get(up)!;
      else if (first) out = core.charAt(0).toUpperCase() + core.slice(1).toLowerCase();
      else out = core.toLowerCase();
      first = false;
      return `${pre}${out}${post}`;
    })
    .join("");
}

/**
 * The stored brief's own "Why it matters" line (front page enhancement 6.2),
 * after the current validator; null when the brief has none. Nothing new is
 * written: it is a sentence the grounded brief already contains.
 */
export function whyItMattersOf(input: {
  briefMd: string | null | undefined;
  sourceTexts?: readonly string[];
  eventTime?: string | null;
}): string | null {
  if (!input.briefMd) return null;
  const { md } = validateAiText({
    md: input.briefMd,
    sourceTexts: input.sourceTexts ?? [],
    eventTime: input.eventTime ?? null,
  });
  for (const line of md.split("\n")) {
    const m = /^\s*\*{0,2}why it matters:?\*{0,2}:?\s*(.+)$/i.exec(line);
    if (m) {
      const t = plain(m[1]!)
        .replace(/^[—–-]\s*/, "")
        .trim();
      const w = words(t);
      if (w.length >= 6) return w.length > 30 ? `${w.slice(0, 30).join(" ")}…` : t;
    }
  }
  return null;
}
