import { validatedMd } from "@/lib/news/ai-validator";
import { readCluster } from "@/lib/news/read";

/**
 * Mizaan 2.0 (§8.7): the body of a briefing entry — the story's dek (its
 * source's own line, ≤ 40 words) and the opening paragraph of its AI-written
 * summary, shown through the WS1 validator exactly as the story page shows
 * it. Reads stored stories only; no model call.
 */
export interface BriefEntry {
  slug: string;
  title: string;
  dek: string | null;
  section: string;
  sourceCount: number;
  eventTime: string;
  /** First paragraph of the AI summary; null when the story has none. */
  lede: string | null;
}

/** PURE: the first prose paragraph of a markdown body (no heading, no list). */
export function firstParagraph(md: string): string | null {
  for (const block of md.split(/\n\s*\n/)) {
    const t = block.trim();
    if (!t || /^(#|[-*] |\d+\. |>)/.test(t)) continue;
    return t.replace(/\s+/g, " ");
  }
  return null;
}

export async function briefEntries(slugs: readonly string[]): Promise<BriefEntry[]> {
  const out: BriefEntry[] = [];
  for (const slug of slugs) {
    const d = await readCluster(slug).catch(() => null);
    if (!d) continue;
    const c = d.cluster;
    const md = d.body
      ? validatedMd(c.slug, {
          md: d.body.md,
          sourceTexts: d.members.flatMap((m) => [m.headline, m.dek ?? ""]),
          eventTime: c.eventTime,
        })
      : null;
    out.push({
      slug: c.slug,
      title: c.title,
      dek: c.dek,
      section: c.section,
      sourceCount: c.sourceCount,
      eventTime: c.eventTime,
      lede: md ? firstParagraph(md) : null,
    });
  }
  return out;
}
