import { readReactionRows } from "@/components/market/MarketReaction";
import { flag } from "@/lib/flags";
import { mentionedMarkets } from "@/lib/market/reaction";
import type { KeyNumber } from "./key-number";

/**
 * v3 Phase 7A (`seoV3`): the key number for a story's share image — the
 * first market the story names that has a stored move, with the date it
 * refers to and its recent stored values. Null when the flag is off, the
 * story names no market, or nothing is stored (the card then shows no number).
 * Percentages are currency-neutral, so the USD read is only for the lookup.
 */
export async function storyKeyNumber(cluster: {
  section: string;
  title: string;
  dek: string | null;
}): Promise<KeyNumber | null> {
  if (!flag("seoV3")) return null;
  const keys = mentionedMarkets(cluster.section, cluster.title, cluster.dek);
  if (keys.length === 0) return null;
  const rows = await readReactionRows(keys, "USD");
  const row = rows.find(
    (r) => r.changePct !== null && r.asOf !== null && Number.isFinite(r.changePct),
  );
  if (!row || row.changePct === null || !row.asOf) return null;
  return {
    label: row.label,
    pct: row.changePct,
    date: row.asOf.slice(0, 10),
    spark: row.trend,
  };
}
