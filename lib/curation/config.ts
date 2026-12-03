import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { z } from "zod";

/**
 * Load the committed, human-editable curation registries (§9, §10). Parsed and
 * Zod-validated at the boundary. These are the reviewable rule files that a
 * deterministic engine beats a model with.
 */
const CONTENT_DIR = join(process.cwd(), "content");

const SourceSchema = z.object({
  id: z.string(),
  name: z.string(),
  homepage: z.string().optional(),
  feed_url: z.string(),
  kind: z.enum(["rss", "api"]),
  region: z.string().optional(),
  tier: z.enum(["wire", "outlet", "regulator", "primary"]),
  trust_score: z.number(),
  license_note: z.string().min(1), // §10: every source needs an explicit note
  active: z.boolean(),
  /**
   * The section a story from this feed takes when no rule places it, and the
   * only sections the feed may publish into. They stop a single-subject feed
   * (NASA, WHO) from being mis-filed by a stray keyword (lib/curation/section.ts).
   */
  default_section: z.string().optional(),
  allowed_sections: z.array(z.string()).optional(),
  /**
   * At most this many of the feed's stories are taken per ingest run, newest
   * first — so one prolific feed cannot swamp the wire.
   */
  max_items_per_run: z.number().int().positive().optional(),
  /**
   * For slow specialist feeds (filings, a firm's own releases) that publish
   * weekly rather than hourly: their stories are clustered from this many days
   * back instead of the usual 48 hours (2026-11-28), so a deal section is not
   * empty between releases. Stories keep their real dates and rank by them.
   */
  lookback_days: z.number().int().positive().max(14).optional(),
  /**
   * Store the headline and link only, never the feed's description, and write
   * no AI article from it (owner decision for PR Newswire, 2026-11-28).
   */
  headline_only: z.boolean().optional(),
  /**
   * Keep only items that read as deals (IPO, M&A, private equity, venture,
   * sukuk and bonds), so a general press-release wire cannot flood Markets.
   */
  deals_only: z.boolean().optional(),
  /**
   * Drop items whose headline matches any of these patterns (case-insensitive
   * regular expressions), e.g. the CBO's routine bill cost estimates
   * (Wall Street sources, 2026-12-01).
   */
  exclude_titles: z.array(z.string()).optional(),
});
export type SourceConfig = z.infer<typeof SourceSchema>;

const EntitySchema = z.object({
  name: z.string(),
  kind: z.string(),
  aliases: z.array(z.string()).default([]),
});
export type EntityConfig = z.infer<typeof EntitySchema>;

function read(file: string): unknown {
  return parse(readFileSync(join(CONTENT_DIR, file), "utf8"));
}

export function loadSources(): SourceConfig[] {
  const raw = read("sources.yaml") as { sources?: unknown };
  return z.array(SourceSchema).parse(raw.sources ?? []);
}

export function loadEntities(): EntityConfig[] {
  const raw = read("entities.yaml") as { entities?: unknown };
  return z.array(EntitySchema).parse(raw.entities ?? []);
}

/** v3 Phase 3: entities for the entity index only (never the clustering boost). */
export function loadExtraEntities(): EntityConfig[] {
  const raw = read("entity-extra.yaml") as { entities?: unknown };
  return z.array(EntitySchema).parse(raw.entities ?? []);
}

export function loadTopics(): Record<string, string[]> {
  const raw = read("topics.yaml") as { topics?: unknown };
  return z.record(z.string(), z.array(z.string())).parse(raw.topics ?? {});
}

export function loadTickers(): Record<string, string[]> {
  const raw = read("tickers.yaml") as { tickers?: unknown };
  return z.record(z.string(), z.array(z.string())).parse(raw.tickers ?? {});
}
