/**
 * Post-generation validator for AI-written text (Mizaan 2.0, master prompt
 * 5.7 and 5.8; audit defects #12 and #13). PURE and deterministic, applied
 * when a stored AI body is shown — the existing generation rules and stored
 * text are untouched.
 *
 *  1. Weekdays come from data: a weekday the sources do not support is
 *     replaced with the weekday of the story's dated event, or dropped when
 *     no single date is known. ("fell … on Tuesday" for 9 Dec 2026, a
 *     Wednesday, becomes "on Wednesday".)
 *  2. No unattributed voices: a sentence that leans on "traders", "analysts",
 *     "market participants", "observers", "sources" and the like is removed
 *     unless the cited sources themselves mention them.
 *
 * Headings and list markers are kept; only sentences change. Every removal or
 * correction is reported so the caller can log it.
 */

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

const WEEKDAY_RE = new RegExp(`\\b(${WEEKDAYS.join("|")})('s)?\\b`, "g");

/** Voices the model may not invent (5.7). */
const VOICES =
  /\b(traders?|analysts?|market participants?|market watchers?|observers?|economists?|strategists?|experts?|insiders?)\b|\bsources (said|say|says|told|familiar|close)\b/i;

export interface ValidatorInput {
  /** Stored AI markdown. */
  md: string;
  /** Headlines and deks of the cited sources (what the model was given). */
  sourceTexts: readonly string[];
  /** ISO time of the story's event (first report). */
  eventTime?: string | null;
}

export interface ValidatorResult {
  md: string;
  /** Sentences removed, for the log. */
  removed: string[];
  /** Weekday corrections, e.g. "Tuesday → Wednesday". */
  corrected: string[];
}

function weekdayOfUtcDate(y: number, m: number, d: number): string {
  return WEEKDAYS[new Date(Date.UTC(y, m, d)).getUTCDay()]!;
}

/** Calendar dates stated in the source texts ("December 09", "9 Dec 2026", ISO). */
export function datesIn(texts: readonly string[], fallbackYear: number): Date[] {
  const out: Date[] = [];
  const mon = MONTHS.map((m) => m.slice(0, 3)).join("|");
  const md = new RegExp(
    `\\b(${mon})[a-z]*\\.?\\s+(\\d{1,2})(?:,?\\s+(\\d{4}))?\\b`,
    "gi",
  );
  const dm = new RegExp(
    `\\b(\\d{1,2})\\s+(${mon})[a-z]*\\.?(?:,?\\s+(\\d{4}))?\\b`,
    "gi",
  );
  const iso = /\b(\d{4})-(\d{2})-(\d{2})\b/g;
  for (const t of texts) {
    for (const m of t.matchAll(md)) {
      const mi = MONTHS.findIndex((x) => x.startsWith(m[1]!.toLowerCase()));
      const day = Number(m[2]);
      if (mi >= 0 && day >= 1 && day <= 31)
        out.push(new Date(Date.UTC(m[3] ? Number(m[3]) : fallbackYear, mi, day)));
    }
    for (const m of t.matchAll(dm)) {
      const mi = MONTHS.findIndex((x) => x.startsWith(m[2]!.toLowerCase()));
      const day = Number(m[1]);
      if (mi >= 0 && day >= 1 && day <= 31)
        out.push(new Date(Date.UTC(m[3] ? Number(m[3]) : fallbackYear, mi, day)));
    }
    for (const m of t.matchAll(iso))
      out.push(new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))));
  }
  return out;
}

/** Split a paragraph into sentences, keeping their trailing punctuation. */
function sentences(p: string): string[] {
  return p.split(/(?<=[.!?])\s+(?=[A-Z"“‘(])/).filter((s) => s.trim() !== "");
}

export function validateAiText(input: ValidatorInput): ValidatorResult {
  const removed: string[] = [];
  const corrected: string[] = [];
  const sourceBlob = input.sourceTexts.join(" \n ");
  const event = input.eventTime ? new Date(input.eventTime) : null;
  const year =
    event && Number.isFinite(event.getTime())
      ? event.getUTCFullYear()
      : new Date().getUTCFullYear();

  // Weekdays the data supports: those of stated source dates (or, with none
  // stated, of the event date in UTC and in Doha), plus any weekday the
  // sources name themselves.
  const stated = datesIn(input.sourceTexts, year);
  const allowed = new Set<string>();
  const eventDays: string[] = [];
  for (const d of stated)
    allowed.add(weekdayOfUtcDate(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  if (stated.length === 0 && event && Number.isFinite(event.getTime())) {
    eventDays.push(
      weekdayOfUtcDate(event.getUTCFullYear(), event.getUTCMonth(), event.getUTCDate()),
    );
    const doha = new Date(event.getTime() + 3 * 3_600_000);
    eventDays.push(
      weekdayOfUtcDate(doha.getUTCFullYear(), doha.getUTCMonth(), doha.getUTCDate()),
    );
    for (const w of eventDays) allowed.add(w);
  }
  for (const w of WEEKDAYS)
    if (new RegExp(`\\b${w}\\b`).test(sourceBlob)) allowed.add(w);
  // The one weekday to substitute: only when the data names a single day.
  const single = allowed.size === 1 ? [...allowed][0]! : null;
  const voiceInSources = VOICES.test(sourceBlob);

  const lines = input.md.split("\n").map((line) => {
    if (/^\s*#/.test(line) || line.trim() === "") return line;
    const lead = /^(\s*(?:[-*]|\d+\.)\s+)/.exec(line)?.[1] ?? "";
    const text = line.slice(lead.length);
    const kept = sentences(text)
      .map((s) => {
        if (!voiceInSources && VOICES.test(s)) {
          removed.push(s.trim());
          return null;
        }
        return s.replace(WEEKDAY_RE, (word: string, day: string, poss?: string) => {
          if (allowed.has(day)) return word;
          if (single) {
            corrected.push(`${day} → ${single}`);
            return `${single}${poss ?? ""}`;
          }
          corrected.push(`${day} → (dropped)`);
          return "\u0000";
        });
      })
      .filter((s): s is string => s !== null)
      .map((s) =>
        s
          // "fell on <dropped>" → "fell"; "<dropped>'s" → "the".
          .replace(/\s+(on|last|this|next)\s+\u0000/g, "")
          .replace(/\u0000('s)?/g, "the")
          .replace(/\s{2,}/g, " "),
      );
    if (kept.length === 0) return null;
    return lead + kept.join(" ");
  });
  return {
    md: lines
      .filter((l): l is string => l !== null)
      .join("\n")
      .replace(/\n{3,}/g, "\n\n"),
    removed,
    corrected,
  };
}

/** validateAiText, logging what changed under a label (e.g. the story slug). */
export function validatedMd(label: string, input: ValidatorInput): string {
  const r = validateAiText(input);
  if (r.removed.length > 0 || r.corrected.length > 0)
    console.warn(
      `[ai-validator] ${label}: removed ${r.removed.length} sentence(s), corrected ${r.corrected.join(", ") || "none"}`,
    );
  return r.md;
}
