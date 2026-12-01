import { groqDraft } from "@/lib/providers/groq";
import {
  SHORT_HEADLINE_TARGET_WORDS,
  cleanHeadline,
  shortHeadlineIssues,
} from "@/lib/news/headline";

/**
 * Short headlines (owner decision, 2026-12-01, Option A). A NEW prompt next to
 * the brief, the Original and the analysis, which stay unchanged. Up to
 * HEADLINES_PER_CALL long source headlines go in ONE call (Groq calls are
 * spaced 20 s apart for the free tier). Each answer is checked on its own
 * (lib/news/headline.ts: length, and no name, number or outcome the source
 * does not state); only answers that pass are returned.
 */
export const HEADLINES_PER_CALL = 15;

export interface HeadlineSource {
  title: string;
  dek: string | null;
}

const SYSTEM = [
  "You shorten news headlines for a global finance news site.",
  `For each numbered headline, write ONE shorter headline of at most ${SHORT_HEADLINE_TARGET_WORDS} words that keeps its main fact.`,
  "Use only facts in that item's headline and summary: no new names, numbers, dates, causes or outcomes, and keep the direction of any move.",
  'You may shorten names: "Fed" for the Federal Reserve, "US" for the United States, "SEC", "ECB", "IMF".',
  "Sentence case (capitalise only the first word and proper names); no clickbait, no question, no quotes, no full stop at the end, no emojis.",
  "Output exactly one line per item, in order, formatted 'N. headline', and nothing else.",
].join(" ");

function userPrompt(items: readonly HeadlineSource[]): string {
  return items
    .map(
      (it, i) =>
        `${i + 1}. Headline: ${cleanHeadline(it.title)}${it.dek ? `\n   Summary: ${cleanHeadline(it.dek).slice(0, 400)}` : ""}`,
    )
    .join("\n");
}

/** PURE: the model's numbered lines, by item index. */
export function parseNumbered(text: string, count: number): (string | null)[] {
  const out: (string | null)[] = Array.from({ length: count }, () => null);
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*(\d{1,2})[.)]\s*(.+?)\s*$/.exec(line);
    if (!m) continue;
    const i = Number(m[1]) - 1;
    if (i >= 0 && i < count && out[i] === null)
      out[i] = m[2]!
        .replace(/\.$/, "")
        .replace(/^["'“]|["'”]$/g, "")
        .replace(/\.$/, "")
        .trim();
  }
  return out;
}

/**
 * Short headlines for up to HEADLINES_PER_CALL items: each entry is the
 * checked headline, or null when the model's answer failed the checks (after
 * one rewrite). Null overall when Groq is unconfigured or unavailable.
 */
export async function shortenHeadlines(
  items: readonly HeadlineSource[],
): Promise<{ headlines: (string | null)[]; model: string } | null> {
  const batch = items.slice(0, HEADLINES_PER_CALL);
  if (batch.length === 0) return { headlines: [], model: "" };
  const problems = (text: string) =>
    parseNumbered(text, batch.length).flatMap((h, i) => {
      if (h === null) return [`item ${i + 1}: missing`];
      return shortHeadlineIssues(h, batch[i]!).map((p) => `item ${i + 1}: ${p}`);
    });
  const draft = await groqDraft({
    system: SYSTEM,
    user: userPrompt(batch),
    maxTokens: 3000,
    accept: problems,
  });
  if (!draft) return null;
  const lines = parseNumbered(draft.text, batch.length);
  return {
    model: draft.model,
    headlines: lines.map((h, i) =>
      h && shortHeadlineIssues(h, batch[i]!).length === 0 ? cleanHeadline(h) : null,
    ),
  };
}
