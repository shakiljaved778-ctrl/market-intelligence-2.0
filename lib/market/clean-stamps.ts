import { stampText } from "@/lib/market/provenance";
import type { NowTabData } from "@/lib/market/markets-now";
import { rowItemOfStamp, rowStamp } from "@/lib/market/row-stamp";

/**
 * Front page enhancement E1 (m3Brand): Markets now without provider names.
 * Each tab gets one session line ("Close, 17 Dec"); a row whose value is from
 * another day shows only that date; every row keeps its full stamp (with the
 * provider) for the tooltip and screen readers. PURE.
 */
export function cleanTabs(tabs: readonly NowTabData[]): NowTabData[] {
  return tabs.map((t) => {
    const line = rowStamp(t.rows.map((r) => rowItemOfStamp(r.key, r.stampInput)));
    return {
      ...t,
      sessionLine: line.row,
      rows: t.rows.map((r) => {
        const full = r.stampInput ? stampText(r.stampInput) : r.stamp;
        // A peg or a demo value keeps its own words (no provider to drop).
        const own =
          r.stampInput && !r.stampInput.demo && !/peg/i.test(r.stampInput.cadence ?? "")
            ? (line.notes.get(r.key) ?? null)
            : r.stamp;
        return { ...r, stamp: own, stampTitle: full };
      }),
    };
  });
}
