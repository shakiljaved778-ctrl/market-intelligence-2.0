import type { NextItem } from "@/components/news/AnalysisPanel";
import {
  briefFigureTrace,
  confidence,
  disagreements,
  keyNumbers,
  type PanelReport,
} from "@/lib/analysis/story-panel";
import { loadSources } from "@/lib/curation/config";
import { readCalendars } from "@/lib/market/calendar";
import type { ClusterMember, WireCluster } from "@/lib/news/read";

/**
 * v3 Phase 4 (part A): everything the story page's analysis panel shows, from
 * the story, its reports and the stored earnings calendar. No model call.
 */
let tiers: Map<string, string> | null = null;

export async function storyPanel(
  cluster: WireCluster,
  members: ClusterMember[],
  body: { md: string; model: string } | null,
) {
  if (!tiers) tiers = new Map(loadSources().map((s) => [s.id, s.tier]));
  const reports: PanelReport[] = members.map((m) => ({
    headline: m.headline,
    dek: m.dek,
    sourceName: m.sourceName,
    url: m.url,
    publishedAt: m.publishedAt,
  }));
  const conflicts = disagreements(reports);
  const conf = confidence(
    cluster.sourceIds.map((id) => tiers!.get(id) ?? null),
    conflicts,
  );
  const cal = await readCalendars().catch(() => null);
  const next: NextItem[] = (cal?.earnings ?? [])
    .filter((e) => cluster.tickers.includes(e.symbol.toUpperCase()))
    .slice(0, 3)
    .map((e) => ({
      date: e.date,
      text: `${e.symbol} reports results${e.hour === "bmo" ? " before the open" : e.hour === "amc" ? " after the close" : ""} (Finnhub calendar)`,
      href: `/quote/${e.symbol}`,
    }));
  const made = [
    `Ranking, confidence and the figures in this box are computed by fixed rules from the ${reports.length} ${reports.length === 1 ? "report" : "reports"} listed below.`,
  ];
  if (body) {
    const t = briefFigureTrace(body.md, reports);
    made.push(
      `The summary above was written by AI (${body.model}) from those reports. Before it is published, every figure and named institution it uses must appear in the reports or the market data it was given; a summary that fails is not published.`,
    );
    if (t.total > 0)
      made.push(
        t.traced === t.total
          ? t.total === 1
            ? "The one figure in the summary appears in the reports listed below."
            : `All ${t.total} figures in the summary appear in the reports listed below.`
          : `${t.traced} of ${t.total} figures in the summary appear in the reports listed below; the others come from the market data it was given when it was written.`,
      );
  }
  return {
    level: conf.level,
    reason: conf.reason,
    numbers: keyNumbers(reports),
    conflicts,
    next,
    made,
  };
}
