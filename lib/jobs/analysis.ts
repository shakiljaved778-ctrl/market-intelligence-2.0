import { loadSources } from "@/lib/curation/config";
import { checkExclusion } from "@/lib/curation/exclusions";
import { classifyRegion, type Region } from "@/lib/curation/region";
import { classifySection } from "@/lib/curation/section";
import { flag } from "@/lib/flags";
import { geoTags } from "@/lib/news/mix";
import { mentionedMarkets } from "@/lib/market/reaction";
import { buildRow } from "@/lib/market/markets-now";
import { itemsByKey, readMarketsNowInputs } from "@/lib/market/markets-now-read";
import {
  sourceConflicts,
  type AnalysisMarketRow,
  type AnalysisReport,
  type Lens,
} from "@/lib/analysis/verify";
import type { DbWireRow } from "@/lib/db/queries/wire";

/**
 * Mizaan Edge analysis job (global repositioning §6, owner decision
 * 2026-11-30: 2–4 pieces a day, alongside the 12-hourly Mizaan Original).
 * Runs at the end of each cluster job; writes at most one piece per run, at
 * least ANALYSIS_MIN_GAP_H apart and at most ANALYSIS_MAX_PER_DAY a day, so the
 * story briefs keep most of the Groq allowance. A draft that fails
 * verification is stored for review and never shown.
 */
export const ANALYSIS_MAX_PER_DAY = 4;
export const ANALYSIS_MIN_GAP_H = 5;
export const ANALYSIS_MAX_AGE_H = 24;
export const ANALYSIS_MIN_SOURCES = 2;
export const ANALYSIS_MAX_REPORTS = 6;

const ANALYSIS_SECTIONS = new Set([
  "markets",
  "economy",
  "privateequity",
  "ibanking",
  "venture",
  "realestate",
]);

export interface AnalysisCandidate {
  row: DbWireRow;
  section: string;
  region: Region;
  lens: Lens;
  reports: AnalysisReport[];
}

let regions: Map<string, string> | null = null;
function sourceRegion(id: string | null): string | null {
  if (!id) return null;
  if (!regions) {
    regions = new Map();
    for (const s of loadSources()) if (s.region) regions.set(s.id, s.region);
  }
  return regions.get(id) ?? null;
}

/** Distinct-source reports that carry a summary (headline-only feeds give none). */
function reportsOf(row: DbWireRow): AnalysisReport[] {
  const seen = new Set<string>();
  const out: AnalysisReport[] = [];
  for (const m of [...row.members].sort(
    (a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt),
  )) {
    if (!m.dek || seen.has(m.sourceName)) continue;
    seen.add(m.sourceName);
    out.push({
      title: m.headline,
      dek: m.dek,
      source: m.sourceName,
      url: m.url,
      publishedAt: m.publishedAt,
    });
  }
  return out.slice(0, ANALYSIS_MAX_REPORTS);
}

/**
 * PURE: the story to analyse next — fresh, financial, reported by at least two
 * sources with summaries, not excluded and not analysed in the last week. The
 * lens alternates with the previous piece (a global story gets the Gulf
 * impact lens, a Middle East story the global lens), falling back to the
 * strongest story either way.
 */
export function pickAnalysisStory(
  rows: DbWireRow[],
  opts: { now: number; analysed: ReadonlySet<string>; lastLens: Lens | null },
): AnalysisCandidate | null {
  const candidates: AnalysisCandidate[] = [];
  for (const row of [...rows].sort((a, b) => b.importanceScore - a.importanceScore)) {
    if (opts.analysed.has(row.slug)) continue;
    const age = opts.now - Date.parse(row.eventTime);
    if (!(age >= -3_600_000 && age <= ANALYSIS_MAX_AGE_H * 3_600_000)) continue;
    const section = classifySection({
      title: row.title,
      dek: row.primaryDek,
      topics: row.topics,
      tickers: row.tickers,
      sourceId: row.primarySourceId,
    });
    // Sports qualifies for the business of sport only (brief §7.2).
    if (
      !ANALYSIS_SECTIONS.has(section) &&
      !(section === "sports" && row.topics.includes("sports_business"))
    )
      continue;
    const reports = reportsOf(row);
    // Two or more sources wherever possible (brief §6.1); a single source
    // with a summary is a fallback, used only when no multi-source story exists.
    if (reports.length < 1) continue;
    const texts = [
      row.title,
      row.primaryDek ?? "",
      ...reports.flatMap((r) => [r.title, r.dek ?? ""]),
    ];
    if (checkExclusion({ texts }).excluded) continue;
    const region = classifyRegion({
      title: row.title,
      dek: row.primaryDek,
      sourceRegion: sourceRegion(row.primarySourceId),
    });
    const bucket = geoTags({ region, title: row.title, dek: row.primaryDek }).primary;
    candidates.push({
      row,
      section,
      region,
      lens: bucket === "global" ? "gulf" : "global",
      reports,
    });
  }
  const want: Lens | null =
    opts.lastLens === "gulf" ? "global" : opts.lastLens ? "gulf" : null;
  const multi = candidates.filter((c) => c.reports.length >= ANALYSIS_MIN_SOURCES);
  const pool = multi.length > 0 ? multi : candidates;
  return (want ? pool.find((c) => c.lens === want) : null) ?? pool[0] ?? null;
}

const CURRENCY_NAMES: Record<string, string> = {
  USD: "US dollar",
  EUR: "euro",
  GBP: "pound",
  JPY: "yen",
  INR: "rupees",
  QAR: "riyals",
  SAR: "riyals",
  AED: "dirhams",
};

/**
 * PURE: a market row's label for the model, with its meaning spelled out so a
 * direction cannot be misread (QA, 1 Dec: "USD/INR −0.74%" was written as "the
 * rupee slipped"). FX: what one unit of the base currency buys now versus the
 * previous fixing; daily series: that it is a daily spot observation.
 */
export function marketLabel(r: {
  label: string;
  via: string | null;
  changePct: number | null;
  latency: string | null;
}): string {
  const base = r.via ? `${r.label} (${r.via})` : r.label;
  const fx = /^([A-Z]{3})\/([A-Z]{3})$/.exec(r.label);
  if (fx && r.changePct !== null && r.latency !== "peg") {
    const [, b, q] = fx;
    const more = r.changePct > 0;
    return `${base} — one ${CURRENCY_NAMES[b!] ?? b} buys ${more ? "more" : "fewer"} ${CURRENCY_NAMES[q!] ?? q} than at the previous fixing (${b} ${more ? "stronger" : "weaker"} against ${q})`;
  }
  if (r.latency === "daily" && /crude|gas/i.test(r.label))
    return `${base} — daily spot price (not futures)`;
  return base;
}

/** Stored values for the benchmarks the story names (plus Brent for the Gulf lens). */
export async function marketFor(
  c: AnalysisCandidate,
): Promise<{ keys: string[]; rows: AnalysisMarketRow[] }> {
  const named = mentionedMarkets(c.section, c.row.title, c.row.primaryDek);
  const keys = [...new Set([...named, ...(c.lens === "gulf" ? ["BRENT"] : [])])].slice(
    0,
    5,
  );
  const items = itemsByKey(keys);
  if (items.length === 0) return { keys: [], rows: [] };
  const inputs = await readMarketsNowInputs(items);
  const now = Date.now();
  const built = items
    .map((i) => buildRow(i, inputs, "USD", now))
    .filter((r) => r.value && !r.demo);
  return {
    keys: built.map((r) => r.key),
    rows: built.map((r) => ({
      label: marketLabel(r),
      value: r.value!,
      change: r.change,
      changePct: r.changePct,
      stamp: r.stamp,
    })),
  };
}

function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60)
    .replace(/-$/, "");
}

/** One run: write at most one piece. Returns a one-line summary for the log. */
export async function analysisTask(now = Date.now()): Promise<string> {
  if (!flag("globalV2")) return "off (globalV2)";
  const { isGroqConfigured, groqDailyLimitReached } = await import(
    "@/lib/providers/groq"
  );
  if (!isGroqConfigured()) return "skipped: Groq not configured";
  if (groqDailyLimitReached(now)) return "skipped: Groq daily limit";
  const { dbAnalysesSince, persistAnalysis } = await import(
    "@/lib/db/queries/analyses"
  );
  const week = await dbAnalysesSince(new Date(now - 7 * 86_400_000));
  const today = week.filter((a) => now - Date.parse(a.createdAt) <= 86_400_000);
  if (today.length >= ANALYSIS_MAX_PER_DAY) return `skipped: ${today.length} today`;
  const last = week[0];
  if (last && now - Date.parse(last.createdAt) < ANALYSIS_MIN_GAP_H * 3_600_000)
    return "skipped: last piece is recent";

  const { dbReadWire } = await import("@/lib/db/queries/wire");
  const pick = pickAnalysisStory(await dbReadWire(2), {
    now,
    analysed: new Set(week.map((a) => a.clusterSlug)),
    lastLens: last?.lens ?? null,
  });
  if (!pick) return "skipped: no eligible story with a cited summary";

  const market = await marketFor(pick);
  const conflicts = sourceConflicts(pick.reports);
  const { generateAnalysis } = await import("@/lib/providers/groq-analysis");
  const draft = await generateAnalysis({
    lens: pick.lens,
    reports: pick.reports,
    market: market.rows,
    conflicts,
    date: new Date(now).toISOString(),
  });
  if (!draft) return `no draft for ${pick.row.slug}`;
  const title = draft.parsed?.title ?? pick.row.title;
  const stamp = new Date(now).toISOString().slice(0, 13).replace(/[-T]/g, "");
  const slug = `${slugify(title)}-${stamp}`;
  await persistAnalysis({
    slug,
    status: draft.status,
    lens: pick.lens,
    clusterSlug: pick.row.slug,
    title,
    takeaways: draft.parsed?.takeaways ?? [],
    bodyMd: draft.parsed?.body ?? draft.text,
    sources: pick.reports,
    marketKeys: market.keys,
    issues: draft.issues,
    conflicts: conflicts.map((c) =>
      c.values.map((v) => `${v.source}: ${v.text}`).join(" vs "),
    ),
    model: draft.model,
  });
  return `${draft.status}: ${slug}${draft.issues.length ? ` (${draft.issues.length} issue(s))` : ""}`;
}
