import { z } from "zod";
import { groqDraft } from "@/lib/providers/groq";
import { factsLines, type BriefFacts } from "./facts";
import { briefProblems, numbersIn, type MizaanBriefBody } from "./validate";

/**
 * Front page v2, Feature B: "The Mizaan Brief" for each Lead Stack story.
 * A NEW prompt beside the existing ones (which stay unchanged), sent through
 * the existing Groq client (groqDraft: same models, pacing and daily limits),
 * only from scheduled jobs — never on page render. A brief that fails the
 * accuracy checks is replaced by an extractive summary built from the facts.
 */
export interface MizaanBrief extends MizaanBriefBody {
  slug: string;
  /** "ai" = AI-assisted summary; "extractive" = the reports' own wording. */
  kind: "ai" | "extractive";
  sources: { name: string; url: string }[];
  model: string | null;
  generatedAt: string;
  /** Why an AI draft was not used (extractive only). */
  issues: string[];
}

export const BRIEF_PROMPT_VERSION = "mb1";

export const BRIEF_SYSTEM = [
  "You write 'The Mizaan Brief': a short, structured summary of one financial news story for investors and finance professionals.",
  "Return ONLY a JSON object with these keys:",
  '"whatHappened": 1–2 sentences; start with the actor and the key number.',
  '"whyItMatters": an array of 2–3 short bullets for investors (no bullet characters).',
  '"keyNumbers": an array of 2–4 objects {"label": short label, "value": the figure with its unit or sign}; use only figures from the facts; use fewer chips if the facts have fewer figures.',
  '"watchNext": one line naming the next date or catalyst the facts mention, or null if they mention none.',
  "Aim for 120–200 words when the facts allow. When the facts are thin, write less (50 words is fine): never pad with details, reasons, events or context the facts do not state.",
  '"whatHappened" and "watchNext" must state only what the facts say; "whyItMatters" may explain significance in general terms but must not add new facts.',
  "Accuracy rules, which outrank length: use ONLY the facts given. Every number must appear in the facts exactly; never compute, round differently, convert or estimate a number. Never add dates, forecasts, history, names or reasons the facts do not state.",
  "Neutral tone. No investment advice (no buy/sell/hold), no hype adjectives, no first person, no 'analysts said' or 'traders said' unless a source says so.",
  "Write original wording; do not copy sentences from the reports.",
  "For Qatar, cover markets and the economy only: never its politics, government, ministers, diplomacy or geopolitics.",
].join(" ");

export function briefUser(f: BriefFacts): string {
  return ["Facts:", ...factsLines(f)].join("\n");
}

const Body = z.object({
  whatHappened: z.string().min(10),
  whyItMatters: z.array(z.string().min(3)).min(1).max(4),
  keyNumbers: z.array(z.object({ label: z.string(), value: z.string() })).max(6),
  watchNext: z.string().nullable().optional(),
});

/** The JSON object in a model reply (tolerates code fences). */
export function parseBrief(text: string): MizaanBriefBody | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const parsed = Body.safeParse(JSON.parse(text.slice(start, end + 1)));
    if (!parsed.success) return null;
    const b = parsed.data;
    return {
      whatHappened: b.whatHappened.trim(),
      whyItMatters: b.whyItMatters.map((x) => x.trim().replace(/^[-•*]\s*/, "")),
      keyNumbers: b.keyNumbers
        .map((k) => ({ label: k.label.trim(), value: k.value.trim() }))
        .filter((k) => k.label && k.value),
      watchNext: b.watchNext?.trim() || null,
    };
  } catch {
    return null;
  }
}

const words = (t: string, n: number) => {
  const w = t.split(/\s+/).filter(Boolean);
  return w.length <= n ? t : `${w.slice(0, n).join(" ")}…`;
};

/**
 * The fallback: the lead report's own headline and summary (permitted
 * display: headline + summary of at most 40 words, attributed), with market
 * moves as the only key numbers. No AI text.
 */
export function extractiveBrief(f: BriefFacts, issues: string[] = []): MizaanBrief {
  const lead = f.sources[0];
  const what = lead
    ? `${lead.headline}${lead.dek ? ` — ${words(lead.dek, 40)}` : ""}`
    : f.title;
  return {
    slug: f.slug,
    kind: "extractive",
    whatHappened: what,
    whyItMatters: [],
    keyNumbers: f.markets.slice(0, 4).map((m) => ({
      label: m.symbol,
      value: `${m.changePct > 0 ? "▲ +" : m.changePct < 0 ? "▼ −" : ""}${Math.abs(m.changePct).toFixed(2)}%`,
    })),
    watchNext: null,
    sources: f.sources.map((s) => ({ name: s.name, url: s.url })),
    model: null,
    generatedAt: new Date().toISOString(),
    issues,
  };
}

/** A brief for one story: AI when it passes every check, else extractive. */
export async function generateMizaanBrief(f: BriefFacts): Promise<MizaanBrief> {
  if (f.sources.length === 0) return extractiveBrief(f, ["no source reports"]);
  const draft = await groqDraft({
    system: BRIEF_SYSTEM,
    user: briefUser(f),
    maxTokens: 1500,
    accept: (text) => {
      const b = parseBrief(text);
      return b ? briefProblems(b, f) : ["reply was not the JSON object asked for"];
    },
  });
  if (!draft) return extractiveBrief(f, ["model unavailable"]);
  const body = parseBrief(draft.text);
  const problems = body
    ? briefProblems(body, f)
    : ["reply was not the JSON object asked for"];
  if (!body || problems.length > 0) return extractiveBrief(f, problems);
  // A "watch next" line that names no catalyst ("QFC Connect 2026") is dropped.
  if (body.watchNext && body.watchNext.split(/\s+/).length < 4) body.watchNext = null;
  return {
    ...body,
    slug: f.slug,
    kind: "ai",
    sources: f.sources.map((s) => ({ name: s.name, url: s.url })),
    model: draft.model,
    generatedAt: new Date().toISOString(),
    issues: [],
  };
}

/** For tests and the methodology page: the numbers a brief uses. */
export const briefNumbers = (b: MizaanBriefBody) =>
  numbersIn(
    [b.whatHappened, ...b.whyItMatters, ...b.keyNumbers.map((k) => k.value)].join(" "),
  );
