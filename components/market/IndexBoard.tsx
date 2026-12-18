import Link from "next/link";
import { ChangePill } from "@/components/market/ChangePill";
import { readIndexBoard, type BoardCard } from "@/lib/market/board";
import { getDisplayCurrency } from "@/lib/currency/server";
import { compactStamp, stampText } from "@/lib/market/provenance";
import { readTrends } from "@/lib/market/read";
import { Sparkline } from "@/components/market/Sparkline";
import { flag } from "@/lib/flags";
import { rowItemOfStamp, rowStamp } from "@/lib/market/row-stamp";

/**
 * Index board — the row of market cards across the top of every page (owner
 * request, 2026-11-27): S&P 500, Nasdaq 100, Dow Jones and Russell 2000 (each
 * via the ETF that tracks it, labelled so), gold, the 10-year yield, oil,
 * Bitcoin and EUR/USD. Every card prints its own source and time; a card with
 * no stored value is not drawn, and with nothing stored the board is absent.
 *
 * With homeV3 each card adds a 30-day sparkline from stored closes.
 *
 * Fixed height (BOARD_HEIGHT) so the streamed board never shifts the page; the
 * layout reserves the same height while it loads.
 */
export const BOARD_HEIGHT_CLASS = "h-[76px]";

function Card({
  card,
  trend,
  clean = false,
  note,
}: {
  card: BoardCard;
  trend?: number[];
  /** m3Brand (E1): no provider name; only a date when this value is older. */
  clean?: boolean;
  note?: string;
}) {
  const full = stampText(card.stamp);
  const body = (
    <span
      // m3Brand: relative keeps the screen-reader stamp inside the scrolling row.
      className={`border-hairline bg-surface flex h-[60px] min-w-[150px] flex-col justify-center rounded-[10px] border px-3 ${clean ? "relative" : ""}`}
      title={full ?? undefined}
    >
      <span className="flex items-baseline gap-1.5">
        <span className="text-ink text-[13px] font-semibold">{card.label}</span>
        {card.via ? <span className="text-ink-3 text-[10px]">{card.via}</span> : null}
      </span>
      <span className="flex items-baseline gap-2">
        <span className="tnum text-ink text-[15px] font-semibold">{card.value}</span>
        <ChangePill pct={card.changePct} className="text-[12px] font-medium" />
        {trend && trend.length > 1 ? (
          <Sparkline
            values={trend}
            up={(trend[trend.length - 1] ?? 0) >= (trend[0] ?? 0)}
            width={44}
            height={14}
            className="self-center"
          />
        ) : null}
      </span>
      {clean ? (
        <span className="text-ink-3 truncate text-[10px]">
          {note ?? ""}
          {full ? <span className="sr-only">{full}</span> : null}
        </span>
      ) : (
        <span className="text-ink-3 truncate text-[10px]">
          {compactStamp(card.stamp)}
        </span>
      )}
    </span>
  );
  return card.href ? (
    <Link href={card.href} className="block">
      {body}
    </Link>
  ) : (
    body
  );
}

export async function IndexBoard() {
  const cards = await readIndexBoard(await getDisplayCurrency());
  if (cards.length === 0) return null;
  // v3 Phase 6 B2 (homeV3): a 30-day line from stored daily closes, only
  // where at least two are stored (never a drawn-in placeholder).
  const trends = flag("homeV3") ? await readTrends(cards.map((c) => c.key)) : {};
  // Front page enhancement E1 (m3Brand): one session line for the board,
  // dates only on older values, sources one link away.
  const clean = flag("m3Brand");
  const line = clean
    ? rowStamp(cards.map((c) => rowItemOfStamp(c.key, c.stamp)))
    : null;
  return (
    <nav
      aria-label="Markets at a glance"
      className={`border-hairline bg-surface-2 border-b ${BOARD_HEIGHT_CLASS}`}
    >
      <ul className="mx-auto flex h-full max-w-[1320px] snap-x items-center gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
        {cards.map((card) => (
          <li key={card.key} className="shrink-0 snap-start">
            <Card
              card={card}
              trend={trends[card.key]}
              clean={clean}
              note={line?.notes.get(card.key)}
            />
          </li>
        ))}
        {line?.row ? (
          <li className="text-ink-3 shrink-0 text-[11px] whitespace-nowrap">
            {line.row}
            {" · "}
            <Link
              href="/data-sources"
              className="hover:text-ink underline-offset-2 hover:underline"
            >
              Sources and delays
            </Link>
          </li>
        ) : null}
        <li className="shrink-0 pr-2">
          <Link href="/markets" className="text-ink-3 hover:text-ink text-[12px]">
            All markets →
          </Link>
        </li>
      </ul>
    </nav>
  );
}
