import Link from "next/link";
import { ChangePill } from "@/components/market/ChangePill";
import { compactStamp, stampText, type StampInput } from "@/lib/market/provenance";
import { readCommodityRows, readCryptoRows, readFxRows } from "@/lib/market/levels";
import { readGccIndices } from "@/lib/market/indices";
import { readUniverse } from "@/lib/market/read";
import { WatchTapeItems } from "@/components/my/WatchTapeItems";
import { instrumentBySymbol } from "@/content/instruments";
import { flag } from "@/lib/flags";
import { sessionFor, type SessionState } from "@/lib/format/session";
import { getDisplayCurrency } from "@/lib/currency/server";
import type { DisplayCurrency } from "@/lib/currency/peg";
import { formatMoney } from "@/lib/format/currency";
import { MarketStrip } from "@/components/market/MarketStrip";

/**
 * Market tape — a smooth CSS marquee of the instruments Mizaan holds a REAL
 * value for: GCC index closes (when a licensed feed supplies them), FX
 * reference rates, energy benchmarks, the largest crypto assets and a handful
 * of US mega-caps. Each item prints its own source and time. With nothing
 * stored the tape does not render at all — it never shows a placeholder level.
 *
 * Pauses on hover/focus; under prefers-reduced-motion it becomes a static
 * scrollable rail (handled in CSS). The track renders the items twice for a
 * seamless loop; the second copy is aria-hidden.
 */
interface TapeItem {
  key: string;
  name: string;
  value: string;
  changePct: number | null;
  stamp: StampInput;
  /** v3 Phase 6 B2: exchange whose session the dot shows (none for FX/commodity fixings). */
  exchange?: string;
}

/** v3 Phase 6 B2: the exchange each GCC index trades on (lib/format/session.ts keys). */
const GCC_EXCHANGE: Record<string, string> = {
  DSM: "QSE",
  TASI: "TADAWUL",
  DFMGI: "DFM",
  ADI: "ADX",
};

const TAPE_EQUITIES = ["ANT", "AAPL", "MSFT", "NVDA", "GOOGL", "AMZN", "TSLA"];

function num(v: number, dp: number): string {
  return v.toLocaleString("en-US", {
    minimumFractionDigits: dp,
    maximumFractionDigits: dp,
  });
}

// Prices follow the USD/QAR toggle (§7); index levels and FX rates do not.
async function tapeItems(currency: DisplayCurrency): Promise<TapeItem[]> {
  const [gcc, fx, commodities, crypto, universe] = await Promise.all([
    readGccIndices(),
    readFxRows(),
    readCommodityRows(),
    readCryptoRows(3),
    readUniverse(),
  ]);
  const items: TapeItem[] = [];
  for (const i of gcc) {
    items.push({
      key: i.symbol,
      name: i.name,
      value: num(i.level, 2),
      changePct: i.changePct,
      stamp: i.stamp,
      exchange: GCC_EXCHANGE[i.symbol],
    });
  }
  for (const r of commodities) {
    items.push({
      key: r.symbol,
      name: r.name,
      value: formatMoney(r.value, currency),
      changePct: r.changePct,
      stamp: { source: r.source, asOf: r.asOf, cadence: r.cadence, demo: r.demo },
    });
  }
  // Mizaan 2.0 (#17, 6.7): the strip also shows USD/QAR at its official peg.
  const m2 = flag("m2Ws1");
  for (const r of fx.filter(
    (f) => f.cadence !== "pegged" || (m2 && f.symbol === "USDQAR"),
  )) {
    items.push({
      key: r.symbol,
      name: r.name.replace(/ /g, ""),
      value: num(r.value, r.value < 10 ? 4 : 2),
      changePct: r.changePct,
      stamp: { source: r.source, asOf: r.asOf, cadence: r.cadence, demo: r.demo },
    });
  }
  for (const r of crypto) {
    items.push({
      key: r.symbol,
      name: r.name,
      value: formatMoney(r.value, currency, {
        maximumFractionDigits: r.value < 10 ? 4 : 2,
      }),
      changePct: r.changePct,
      stamp: { source: r.source, asOf: r.asOf, demo: r.demo },
      exchange: "CRYPTO",
    });
  }
  for (const sym of TAPE_EQUITIES) {
    const row = universe.find((u) => u.symbol === sym);
    if (!row) continue;
    items.push({
      key: row.symbol,
      name: row.symbol,
      value: formatMoney(row.priceUsd, currency),
      changePct: row.changePct,
      stamp: row.priced,
      exchange: instrumentBySymbol(row.symbol)?.exchange,
    });
  }
  return items;
}

/** v3 Phase 6 B2: session dot colours, as in the header's MarketStatus. */
function dotColor(state: SessionState): string {
  if (state === "open") return "var(--up)";
  if (state === "pre" || state === "post") return "var(--signal)";
  return "var(--ink-4)";
}

function Item({ item, now }: { item: TapeItem; now?: Date }) {
  const session = now && item.exchange ? sessionFor(item.exchange, now) : null;
  return (
    <span
      className="border-hairline flex shrink-0 items-center gap-2.5 border-r px-4 py-2"
      title={
        [session?.label, stampText(item.stamp)].filter(Boolean).join(" · ") || undefined
      }
    >
      {session ? (
        <span className="inline-flex items-center">
          <span
            aria-hidden
            className="inline-block h-1.5 w-1.5 rounded-full"
            style={{ background: dotColor(session.state) }}
          />
          <span className="sr-only">{session.label}</span>
        </span>
      ) : null}
      <span className="text-ink-2 text-[11px] font-medium">{item.name}</span>
      <span className="tnum text-ink text-[12px]">{item.value}</span>
      <ChangePill pct={item.changePct} className="text-[11px]" />
      <span className="text-ink-3 text-[10px]">{compactStamp(item.stamp)}</span>
    </span>
  );
}

export async function TickerTape() {
  const currency = await getDisplayCurrency();
  // Mizaan 2.0 (§6.7): the fixed thirteen-market strip replaces the tape.
  if (flag("m2Ws3")) return <MarketStrip currency={currency} />;
  const items = await tapeItems(currency);
  if (items.length === 0) return null;
  // v3 Phase 6 B2 (homeV3): session dots and the reader's watchlist first.
  // Sparklines live on the static index board instead: drawn twice inside the
  // moving tape they cost ~2 s of main-thread blocking (measured).
  // Flag off: the tape is exactly as before.
  const v3 = flag("homeV3");
  const now = v3 ? new Date() : undefined;
  return (
    <div className="border-hairline bg-surface/80 border-b backdrop-blur">
      <div className="ticker-tape" aria-label="Market tape: latest stored prices">
        <div className="ticker-track">
          <Link href="/markets" className="flex">
            {v3 ? <WatchTapeItems currency={currency} /> : null}
            {items.map((item) => (
              <Item key={item.key} item={item} now={now} />
            ))}
          </Link>
          <span className="flex" aria-hidden data-ticker-dup>
            {v3 ? <WatchTapeItems currency={currency} /> : null}
            {items.map((item) => (
              <Item key={`dup-${item.key}`} item={item} now={now} />
            ))}
          </span>
        </div>
      </div>
    </div>
  );
}
