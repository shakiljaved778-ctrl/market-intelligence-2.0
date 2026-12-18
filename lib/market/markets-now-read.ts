import { MARKETS_NOW, type NowItem } from "@/content/markets-now";
import { marketsNowTabs } from "@/content/markets-now-m2";
import { instrumentBySymbol } from "@/content/instruments";
import { readSeries, type MacroSeries } from "@/lib/economy/read";
import { readGccIndices } from "@/lib/market/indices";
import { readFxRows } from "@/lib/market/levels";
import { nowSymbols, type NowInputs } from "@/lib/market/markets-now";
import { readTrends } from "@/lib/market/read";
import { getQuotes } from "@/lib/market/service";

const isCrypto = (sym: string) =>
  sym === "BTC" || sym === "ETH" || instrumentBySymbol(sym)?.assetClass === "crypto";

/**
 * The stored values behind Markets Now rows (no vendor call: quotes, series and
 * FX are what the scheduled jobs already wrote). Pass `items` to read only the
 * rows a story needs.
 */
export async function readMarketsNowInputs(
  items: readonly NowItem[] = marketsNowTabs().flatMap((t) => t.items),
): Promise<NowInputs> {
  const { quotes, series } = nowSymbols([
    { id: "x", label: "x", exchanges: [], items: [...items] },
  ]);
  const needFx = items.some((i) => i.source.kind === "fx");
  const needGcc = items.some((i) => i.source.kind === "gccIndex");
  const [q, s, fx, gcc, trends] = await Promise.all([
    quotes.length > 0 ? getQuotes(quotes).catch(() => new Map()) : new Map(),
    Promise.all(series.map((id) => readSeries(id).catch(() => null))),
    needFx ? readFxRows().catch(() => []) : [],
    needGcc ? readGccIndices().catch(() => []) : [],
    readTrends(quotes.filter((sym) => !isCrypto(sym))).catch(() => ({})),
  ]);
  const seriesMap = new Map<string, MacroSeries>();
  s.forEach((v, i) => {
    if (v) seriesMap.set(series[i]!, v);
  });
  return { quotes: q, series: seriesMap, fx, gcc, trends };
}

/** The Markets Now items with these keys, in the given order. */
export function itemsByKey(keys: string[]): NowItem[] {
  const all = MARKETS_NOW.flatMap((t) => t.items);
  return keys.flatMap((k) => all.filter((i) => i.key === k));
}
