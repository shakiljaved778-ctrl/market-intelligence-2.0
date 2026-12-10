import { ChangePill } from "@/components/market/ChangePill";
import type { NowRow } from "@/lib/market/markets-now";
import { buildRow } from "@/lib/market/markets-now";
import { itemsByKey, readMarketsNowInputs } from "@/lib/market/markets-now-read";
import type { DisplayCurrency } from "@/lib/currency/peg";
import { flag } from "@/lib/flags";
import { contradicts, speaksAbout } from "@/lib/news/contradiction";

const LATENCY: Record<string, string> = {
  daily: "Daily",
  peg: "Peg",
  delayed: "Delayed",
};

/** Stored rows for Markets Now keys; rows with no current value are left out. */
export async function readReactionRows(
  keys: string[],
  currency: DisplayCurrency,
): Promise<NowRow[]> {
  const items = itemsByKey(keys);
  if (items.length === 0) return [];
  try {
    const inputs = await readMarketsNowInputs(items);
    const now = Date.now();
    return items
      .map((i) => buildRow(i, inputs, currency, now))
      .filter((r) => r.value !== null);
  } catch (err) {
    console.error("[reaction] read failed:", err);
    return [];
  }
}

/**
 * "Market reaction" chips (global repositioning §4.4, §6.1): each benchmark's
 * stored value, change and latency, with its source and time on hover.
 */
export function MarketReaction({
  rows: allRows,
  id = "reaction-heading",
  headline,
}: {
  rows: NowRow[];
  id?: string;
  /** The story's headline, for the Mizaan 2.0 contradiction hold (#14). */
  headline?: string;
}) {
  const m2 = flag("m2Ws1");
  // Mizaan 2.0 (6.3): a chip whose move contradicts the story's own direction
  // ("Oil prices decline…" beside Brent +6.5%) is held back and logged.
  const rows =
    m2 && headline
      ? allRows.filter((r) => {
          const held =
            (speaksAbout(headline, r.key) || speaksAbout(headline, r.label)) &&
            contradicts(headline, r.changePct);
          if (held)
            console.warn(`[reaction] held ${r.label} ${r.changePct}%: "${headline}"`);
          return !held;
        })
      : allRows;
  if (rows.length === 0) return null;
  return (
    <section className="mt-4" aria-labelledby={id}>
      <h2 id={id} className="t-micro text-ink-3 mb-1.5">
        Market reaction
      </h2>
      <ul className="flex flex-wrap gap-2">
        {rows.map((r) => (
          <li
            key={r.key}
            className="border-hairline bg-surface inline-flex items-center gap-2 rounded-[6px] border px-2 py-1 text-[12px]"
            title={r.stamp ?? undefined}
          >
            <span className="text-ink-2">
              {r.label}
              {r.via ? (
                <span className="text-ink-4 ml-1 text-[11px]">{r.via}</span>
              ) : null}
            </span>
            <span className="tnum text-ink">{r.value}</span>
            <ChangePill pct={r.changePct} className="text-[11px]" />
            {m2 && r.stamp ? (
              <span className="text-ink-3 text-[11px]">{r.stamp}</span>
            ) : r.latency && r.latency !== "live" ? (
              <span className="t-micro text-ink-4">{LATENCY[r.latency]}</span>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
