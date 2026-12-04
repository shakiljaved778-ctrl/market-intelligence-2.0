import { sourceConflicts, type Conflict } from "@/lib/analysis/verify";

/**
 * v3 Phase 4 (part A, `analysisV3`): the deterministic parts of the story
 * analysis template (brief §9.1): key numbers with their source, where sources
 * disagree, a confidence level with its reason, and a trace of the figures in
 * the AI brief. PURE — no model; every item comes from the reports or the data.
 */
export interface PanelReport {
  headline: string;
  dek: string | null;
  sourceName: string;
  url: string;
  publishedAt: string;
}

export interface KeyNumber {
  /** The figure exactly as the report states it. */
  text: string;
  /** The words around it, from the same report. */
  context: string;
  source: string;
  url: string;
}

const FIGURE_RE =
  /(?:US\$|\$|USD\s?|QAR\s?|QR\s?|SAR\s?|AED\s?|€|£)\s?\d[\d,]*(?:\.\d+)?\s?(?:trillion|billion|bn|million|mn|m)?\b|\b\d[\d,]*(?:\.\d+)?\s?(?:%|per ?cent|percent|basis points|bps)|\b\d[\d,]*(?:\.\d+)?\s(?:trillion|billion|million)\b/gi;

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/percent|per cent/, "%");

/** PURE: money amounts and percentages the reports state, each once, first source wins. */
export function keyNumbers(reports: PanelReport[], max = 6): KeyNumber[] {
  const seen = new Set<string>();
  const out: KeyNumber[] = [];
  for (const r of reports) {
    for (const text of [r.headline, r.dek ?? ""]) {
      for (const m of text.matchAll(FIGURE_RE)) {
        const fig = m[0].trim();
        const key = norm(fig);
        if (seen.has(key)) continue;
        seen.add(key);
        const start = Math.max(0, (m.index ?? 0) - 60);
        const end = Math.min(text.length, (m.index ?? 0) + fig.length + 60);
        const context = `${start > 0 ? "…" : ""}${text.slice(start, end).trim()}${end < text.length ? "…" : ""}`;
        out.push({ text: fig, context, source: r.sourceName, url: r.url });
        if (out.length >= max) return out;
      }
    }
  }
  return out;
}

/** PURE: headline figures on which different sources disagree (lib/analysis/verify.ts). */
export function disagreements(reports: PanelReport[]): Conflict[] {
  return sourceConflicts(
    reports.map((r) => ({
      title: r.headline,
      dek: r.dek,
      source: r.sourceName,
      url: r.url,
      publishedAt: r.publishedAt,
    })),
  );
}

export type ConfidenceLevel = "High" | "Medium" | "Low";

/**
 * PURE: how well the story is supported. High: three or more independent
 * sources, or two with a regulator or primary source, and no disagreement.
 * Low: a single outlet or wire, or sources that disagree on a headline
 * figure. Medium otherwise. The reason says which.
 */
export function confidence(
  sourceTiers: (string | null)[],
  conflicts: Conflict[],
): { level: ConfidenceLevel; reason: string } {
  const n = sourceTiers.length;
  const official = sourceTiers.filter(
    (t) => t === "regulator" || t === "primary",
  ).length;
  const sources = `${n} ${n === 1 ? "source" : "independent sources"}`;
  const off = official > 0 ? `, ${official} official (regulator or primary)` : "";
  if (conflicts.length > 0)
    return {
      level: "Low",
      reason: `${sources}${off}; they disagree on a headline figure`,
    };
  if (n >= 3 || (n >= 2 && official > 0))
    return { level: "High", reason: `${sources}${off}, in agreement` };
  if (n === 1 && official === 0)
    return { level: "Low", reason: "a single report, not yet confirmed elsewhere" };
  return { level: "Medium", reason: `${sources}${off}` };
}

function figures(text: string): string[] {
  return (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => {
    const v = n.replace(/,/g, "");
    return v.includes(".")
      ? v.replace(/0+$/, "").replace(/\.$/, "")
      : String(Number(v));
  });
}

/**
 * PURE: how many figures in the AI brief also appear in the reports listed
 * on the page. Market moves the brief was given when it was written are not
 * in the reports, so `traced` can be lower than `total` without an error.
 */
export function briefFigureTrace(
  md: string,
  reports: PanelReport[],
): { total: number; traced: number } {
  const allowed = new Set(
    figures(
      reports
        .map((r) => `${r.headline} ${r.dek ?? ""} ${r.publishedAt.slice(0, 10)}`)
        .join(" "),
    ),
  );
  const found = [...new Set(figures(md.replace(/^#+.*$/gm, "")))];
  return { total: found.length, traced: found.filter((f) => allowed.has(f)).length };
}
