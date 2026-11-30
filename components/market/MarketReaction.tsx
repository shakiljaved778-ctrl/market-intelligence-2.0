import { ChangePill } from "@/components/market/ChangePill";
import type { NowRow } from "@/lib/market/markets-now";
import { buildRow } from "@/lib/market/markets-now";
import { itemsByKey, readMarketsNowInputs } from "@/lib/market/markets-now-read";
import type { DisplayCurrency } from "@/lib/currency/peg";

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
  rows,
  id = "reaction-heading",
}: {
  rows: NowRow[];
  id?: string;
}) {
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
            {r.latency && r.latency !== "live" ? (
              <span className="t-micro text-ink-4">{LATENCY[r.latency]}</span>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
