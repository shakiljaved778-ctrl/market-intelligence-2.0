import {
  HEADLINE_MAX_CHARS,
  HEADLINE_MAX_WORDS,
  withinHeadlineLimit,
} from "@/lib/news/headline";
import {
  dropSentencesWith,
  originalExclusions,
  speculativePhrases,
  ungroundedFigures,
  ungroundedInstitutions,
  type BriefInput,
} from "@/lib/providers/groq";
import { COUNTRY_TERMS } from "@/lib/curation/region";
import { MENA_TERMS } from "@/lib/news/mix";

/**
 * Mizaan Edge analysis: structure and verification (global repositioning
 * §6.1–6.2). PURE. A piece is published only when every check passes; any
 * remaining finding holds it in the review queue — critical facts that cannot
 * be traced to a cited report or the data feed are never guessed.
 *
 * Checks:
 *  - structure: headline, exactly three takeaways, every required section;
 *  - every figure appears in the reports or the market data given;
 *  - every named institution and multi-word proper name appears in them (or
 *    is a country/region name);
 *  - Qatar editorial exclusions (content/exclusions.yaml);
 *  - no forecast wording the reports do not use (such sentences are dropped);
 *  - no run of COPY_WORDS consecutive words copied from a report;
 *  - where sources state different headline figures, the piece states each
 *    value it uses alongside the other(s), and has a "Where sources differ"
 *    section.
 */
export type Lens = "gulf" | "global";

export interface AnalysisReport {
  title: string;
  dek: string | null;
  source: string;
  url: string;
  publishedAt: string;
}

export interface AnalysisMarketRow {
  label: string;
  value: string;
  change: string | null;
  changePct: number | null;
  stamp: string | null;
}

export interface Conflict {
  kind: "usd" | "pct";
  values: { text: string; source: string }[];
}

export interface ParsedAnalysis {
  title: string;
  takeaways: string[];
  /** Markdown body: the sections, starting at "## What happened". */
  body: string;
  sections: Record<string, string>;
}

export const LENS_HEADING: Record<Lens, string> = {
  gulf: "Gulf impact",
  global: "Global lens",
};
export const DIFFER_HEADING = "Where sources differ";
export const COPY_WORDS = 8;

export function requiredHeadings(lens: Lens): string[] {
  return ["What happened", "Why it matters", LENS_HEADING[lens], "What to watch next"];
}

/** PURE: split a draft into headline, takeaways and sections; null if malformed. */
export function parseAnalysis(text: string): ParsedAnalysis | null {
  const lines = text.trim().split(/\r?\n/);
  const h = lines.findIndex((l) => /^#\s+\S/.test(l));
  if (h < 0) return null;
  const title = lines[h]!.replace(/^#\s+/, "").replace(/\*+/g, "").trim();
  const firstSection = lines.findIndex((l, i) => i > h && /^##\s+\S/.test(l));
  if (firstSection < 0) return null;
  const takeaways = lines
    .slice(h + 1, firstSection)
    .filter((l) => /^\s*[-*•]\s+\S/.test(l))
    .map((l) => l.replace(/^\s*[-*•]\s+/, "").trim());
  const body = lines.slice(firstSection).join("\n").trim();
  const sections: Record<string, string> = {};
  let current: string | null = null;
  for (const line of body.split("\n")) {
    const m = /^##\s+(.+?)\s*$/.exec(line);
    if (m) {
      current = m[1]!.replace(/\*+/g, "").replace(/:$/, "").trim();
      sections[current] = "";
    } else if (current) {
      sections[current] = `${sections[current]}\n${line}`.trim();
    }
  }
  return title ? { title, takeaways, body, sections } : null;
}

const AMOUNT_RE =
  /(?:US\$|\$|USD\s?)\s?(\d{1,4}(?:[.,]\d+)?)\s?(billion|bn|million|mn|m)\b|(\d{1,3}(?:\.\d+)?)\s?(?:%|per ?cent)/gi;

function amounts(
  text: string,
): { kind: Conflict["kind"]; key: string; text: string }[] {
  const out: { kind: Conflict["kind"]; key: string; text: string }[] = [];
  for (const m of text.matchAll(AMOUNT_RE)) {
    if (m[1]) {
      const v = Number(m[1].replace(",", "."));
      const scale = /^b/i.test(m[2]!) ? "bn" : "m";
      out.push({ kind: "usd", key: `${v}${scale}`, text: m[0].trim() });
    } else if (m[3]) {
      out.push({ kind: "pct", key: String(Number(m[3])), text: m[0].trim() });
    }
  }
  return out;
}

/**
 * PURE: headline figures on which reports from DIFFERENT sources disagree —
 * each states exactly one dollar amount (or one percentage) in its headline,
 * and the values differ.
 */
export function sourceConflicts(reports: AnalysisReport[]): Conflict[] {
  const out: Conflict[] = [];
  for (const kind of ["usd", "pct"] as const) {
    const stated = reports
      .map((r) => ({ r, a: amounts(r.title).filter((x) => x.kind === kind) }))
      .filter((x) => x.a.length === 1)
      .map((x) => ({ source: x.r.source, key: x.a[0]!.key, text: x.a[0]!.text }));
    const keys = new Set(stated.map((s) => s.key));
    const sources = new Set(stated.map((s) => s.source));
    if (keys.size > 1 && sources.size > 1) {
      const seen = new Set<string>();
      out.push({
        kind,
        values: stated
          .filter((s) => {
            const id = `${s.source}|${s.key}`;
            if (seen.has(id)) return false;
            seen.add(id);
            return true;
          })
          .map((s) => ({ text: s.text, source: s.source })),
      });
    }
  }
  return out;
}

const SOURCE_NAMES: Record<string, string> = {
  FRED: "Federal Reserve Economic Data, Federal Reserve Bank of St. Louis",
  EIA: "US Energy Information Administration",
  ECB: "European Central Bank",
  Finnhub: "Finnhub",
  CoinGecko: "CoinGecko",
};

/** Everything the model was given, as one text (for grounding checks). */
export function factsOf(
  reports: AnalysisReport[],
  market: AnalysisMarketRow[],
  date: string,
): string {
  return [
    ...reports.flatMap((r) => [
      r.title,
      r.dek ?? "",
      r.source,
      r.publishedAt.slice(0, 10),
    ]),
    ...market.flatMap((m) => [
      m.label,
      m.value,
      m.change ?? "",
      m.changePct === null ? "" : `${m.changePct.toFixed(2)}%`,
      m.stamp ?? "",
    ]),
    date.slice(0, 10),
    // Full names of the data sources named in market stamps, so spelling out
    // an abbreviation ("FRED") is not an invented name.
    ...Object.entries(SOURCE_NAMES)
      .filter(([abbr]) => market.some((m) => (m.stamp ?? "").includes(abbr)))
      .map(([, full]) => full),
  ].join("\n");
}

/** The facts as a BriefInput, so the existing figure/institution checks apply. */
function asBriefInput(facts: string): BriefInput {
  return { title: facts, section: "analysis" };
}

const ALLOWED_NAME_WORDS = new Set(
  [
    ...Object.values(COUNTRY_TERMS).flat(),
    ...MENA_TERMS,
    "Gulf",
    "GCC",
    "Gulf Cooperation Council",
    "Middle East",
    "United States",
    "U.S.",
    "U.S",
    "U.K",
    "US",
    "Wall Street",
    "Europe",
    "European",
    "Asia",
    "Asian",
    "China",
    "Chinese",
    "Indian",
    "American",
    "British",
    "Japanese",
    "German",
    "French",
    "Japan",
    "India",
    "Britain",
    "UK",
    "Federal Reserve",
    "Fed",
    "European Central Bank",
    "ECB",
    "OPEC",
    "Brent",
    "WTI",
    "Mizaan",
    "Treasury",
    "Treasuries",
    "What",
    "Why",
    "The",
    "In",
    "For",
    "This",
    "That",
    "These",
    "It",
    "Its",
    "As",
    "At",
    "On",
    "By",
    "With",
    "While",
    "Both",
    "Neither",
    "When",
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ].flatMap((t) => t.split(/\s+/)),
);

const NAME_RE =
  /\b[A-Z][\w&'-]*(?:\.[A-Z])*(?:[ \t]+(?:of|and|for|the|&|de|al|Al)?[ \t]*[A-Z][\w&'-]*(?:\.[A-Z])*)+/g;

/** PURE: multi-word proper names in `text` that neither the facts nor the allow-list contain. */
export function ungroundedNames(text: string, facts: string): string[] {
  const f = facts.toLowerCase();
  const prose = text
    .split("\n")
    .filter((l) => !/^\s*#/.test(l))
    .join("\n");
  const out = new Set<string>();
  const grounded = (name: string) => {
    if (!/\s/.test(name)) return true;
    if (f.includes(name.toLowerCase())) return true;
    const words = name
      .split(/\s+/)
      .filter((w) => !/^(?:of|and|for|the|&|de|al)$/i.test(w));
    return words.every((w) => ALLOWED_NAME_WORDS.has(w.replace(/[’']s$/, "")));
  };
  for (const m of prose.matchAll(NAME_RE)) {
    let name = m[0]
      .replace(/^(?:The|A|An|In|For|As|At|On|By|With|While|When)\s+/, "")
      .trim();
    // A sentence-initial capital may be grammar ("Higher Brent"): then judge
    // what follows it. A single word left must itself be in the facts or the
    // allow-list, so "Goldman Sachs said" is still caught.
    const before = prose.slice(Math.max(0, (m.index ?? 0) - 3), m.index ?? 0);
    if ((m.index ?? 0) === 0 || /(?:[.!?:]\s+|\n\s*|[-•*]\s+)$/.test(before)) {
      const rest = name
        .split(/\s+/)
        .slice(1)
        .join(" ")
        .replace(/^(?:of|and|for|the|&|de|al)\s+/i, "");
      if (!/\s/.test(rest)) {
        const w = rest.replace(/[’']s$/, "");
        if (!w || f.includes(w.toLowerCase()) || ALLOWED_NAME_WORDS.has(w)) continue;
        if (!grounded(name)) out.add(name);
        continue;
      }
      name = rest;
    }
    // "Finnhub and FRED" is two names, each judged on its own.
    for (const part of name.split(/\s+(?:and|&)\s+/)) {
      const p = part.trim();
      if (p && !grounded(p)) out.add(p);
    }
  }
  return [...out];
}

/**
 * PURE: capitalised word runs in a HEADLINE that are not grounded. Headlines
 * may capitalise ordinary words ("Dollar Nears High on AI Stock Rally"), so a
 * run counts as grounded when each of its words appears (case-insensitive,
 * singular or plural) in the facts or the piece's own body.
 */
export function ungroundedTitleNames(title: string, text: string): string[] {
  const t = ` ${text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")} `;
  const has = (w: string) => {
    const x = w.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!x) return true;
    const stem = x.endsWith("s") ? x.slice(0, -1) : x;
    return t.includes(` ${x} `) || t.includes(` ${stem} `) || t.includes(` ${stem}s `);
  };
  return ungroundedNames(title, "").filter(
    (n) =>
      !n.split(/\s+/).every((w) => /^(?:of|and|for|the|&|de|al)$/i.test(w) || has(w)),
  );
}

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** Sentences/lines, so a run never spans a sentence boundary. */
function segments(text: string): string[][] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map(words)
    .filter((w) => w.length > 0);
}

/** PURE: runs of COPY_WORDS consecutive words copied from a report. */
export function copiedRuns(text: string, reports: AnalysisReport[]): string[] {
  const grams = new Set<string>();
  for (const r of reports)
    for (const w of [...segments(r.title), ...segments(r.dek ?? "")])
      for (let i = 0; i + COPY_WORDS <= w.length; i++)
        grams.add(w.slice(i, i + COPY_WORDS).join(" "));
  const out = new Set<string>();
  for (const w of segments(text))
    for (let i = 0; i + COPY_WORDS <= w.length; i++) {
      const g = w.slice(i, i + COPY_WORDS).join(" ");
      if (grams.has(g)) out.add(g);
    }
  return [...out];
}

/** PURE: conflicting values the piece uses without stating the other(s). */
export function unstatedConflicts(text: string, conflicts: Conflict[]): string[] {
  const out: string[] = [];
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, "");
  const t = norm(text);
  for (const c of conflicts) {
    const used = c.values.filter((v) => t.includes(norm(v.text)));
    if (used.length > 0 && used.length < c.values.length)
      out.push(
        `sources differ (${c.values.map((v) => `${v.source}: ${v.text}`).join(" vs ")}) but the piece gives only ${used.map((u) => u.text).join(", ")}`,
      );
  }
  return out;
}

/**
 * Hedged speculation the reports do not use ("could", "may", "might",
 * "potentially", "likely"): those sentences are dropped, like forecasts. The
 * word counts as sourced when a report uses it.
 */
const HEDGE_RE = /\b(could|may|might|potentially|likely|possibly)\b/gi;
export function hedges(text: string, facts: string): string[] {
  const f = facts.toLowerCase();
  const out = new Set<string>();
  for (const line of text.split("\n")) {
    if (/^\s*#/.test(line)) continue;
    for (const sentence of line.split(/(?<=[.!?])\s+/)) {
      for (const m of sentence.matchAll(HEDGE_RE)) {
        // Sourced only when a report uses the same two-word phrase ("may be"
        // in an RBI notice does not license "may limit").
        const next =
          sentence
            .slice((m.index ?? 0) + m[0].length)
            .trim()
            .split(/\s+/)[0] ?? "";
        const phrase = `${m[0]} ${next.replace(/[^\w-]/g, "")}`.toLowerCase().trim();
        if (!f.includes(phrase)) out.add(sentence.trim());
      }
    }
  }
  return [...out];
}

/** PURE: the text without one "## Heading" section. */
export function dropSection(text: string, heading: string): string {
  const lines = text.split("\n");
  const out: string[] = [];
  let skipping = false;
  for (const line of lines) {
    const h = /^##\s+(.+?)\s*$/.exec(line);
    if (h) skipping = h[1]!.replace(/\*+/g, "").replace(/:$/, "").trim() === heading;
    if (!skipping) out.push(line);
  }
  return out.join("\n").trimEnd();
}

/** PURE: quoted phrases (three words or more) that do not appear in the facts. */
export function unsourcedQuotes(text: string, facts: string): string[] {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  const f = norm(facts);
  const out: string[] = [];
  for (const m of text.matchAll(/[“"]([^”"\n]{3,200})[”"]/g)) {
    const q = m[1]!.trim();
    if (q.split(/\s+/).length < 3) continue;
    if (!f.includes(norm(q))) out.push(q);
  }
  return out;
}

export interface Verification {
  /** The draft after dropping forecast sentences (the only edit allowed). */
  text: string;
  parsed: ParsedAnalysis | null;
  issues: string[];
  /** Forecast or speculative sentences that were removed. */
  dropped: string[];
}

/** PURE: every check on a draft. Empty `issues` = publishable. */
export function verifyAnalysis(
  draft: string,
  ctx: {
    lens: Lens;
    reports: AnalysisReport[];
    market: AnalysisMarketRow[];
    date: string;
    conflicts: Conflict[];
  },
): Verification {
  const facts = factsOf(ctx.reports, ctx.market, ctx.date);
  // Forecast wording the reports never use: drop those sentences (removing
  // text adds no fact), then check what is left.
  const forecasts = [...speculativePhrases(draft, facts), ...hedges(draft, facts)];
  let text = forecasts.length ? dropSentencesWith(draft, forecasts) : draft;
  // A "Where sources differ" section nobody asked for (no conflicting figures)
  // is dropped; removing text adds no fact.
  if (ctx.conflicts.length === 0) text = dropSection(text, DIFFER_HEADING);
  const parsed = parseAnalysis(text);
  const issues: string[] = [];
  if (!parsed)
    return {
      text,
      parsed,
      issues: ["malformed: no headline or sections"],
      dropped: forecasts,
    };

  // Site headline rule (owner, 2026-12-01; lib/news/headline.ts).
  if (!withinHeadlineLimit(parsed.title))
    issues.push(
      `headline longer than ${HEADLINE_MAX_WORDS} words or ${HEADLINE_MAX_CHARS} characters`,
    );
  if (parsed.takeaways.length !== 3)
    issues.push(`needs exactly 3 takeaways (has ${parsed.takeaways.length})`);
  for (const h of requiredHeadings(ctx.lens))
    if (!parsed.sections[h]?.trim()) issues.push(`missing section "${h}"`);
  if (ctx.conflicts.length > 0 && !parsed.sections[DIFFER_HEADING]?.trim())
    issues.push(`missing section "${DIFFER_HEADING}"`);

  const all = [parsed.title, ...parsed.takeaways, parsed.body].join("\n");
  const brief = asBriefInput(facts);
  issues.push(
    ...ungroundedFigures(all, brief).map(
      (f) => `figure ${f} is not in the sources or data`,
    ),
    ...ungroundedInstitutions(all, brief).map(
      (n) => `institution "${n}" is not in the sources`,
    ),
    ...ungroundedNames([...parsed.takeaways, parsed.body].join("\n"), facts).map(
      (n) => `name "${n}" is not in the sources`,
    ),
    ...ungroundedTitleNames(parsed.title, `${facts}\n${parsed.body}`).map(
      (n) => `headline name "${n}" is not in the sources`,
    ),
    ...unsourcedQuotes(all, facts).map((q) => `quote "${q}" is not in the sources`),
    ...originalExclusions(all).map((t) => `excluded topic "${t}"`),
    ...copiedRuns(all, ctx.reports).map((g) => `copied wording "${g}"`),
    ...unstatedConflicts(all, ctx.conflicts),
  );
  return { text, parsed, issues: [...new Set(issues)], dropped: forecasts };
}
