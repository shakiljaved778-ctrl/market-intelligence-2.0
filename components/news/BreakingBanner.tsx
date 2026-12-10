import Link from "next/link";
import type { BreakingItem } from "@/lib/news/breaking";
import { flag } from "@/lib/flags";
import { stampTextM2 } from "@/lib/market/provenance";

const TIME = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Qatar",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/**
 * Breaking / Developing strip (global repositioning §5.3). The trigger is
 * deterministic (lib/news/breaking.ts); the text is the story's own headline
 * or a computed market move with its time.
 */
export function BreakingBanner({ item }: { item: BreakingItem }) {
  const at = /^\d{4}-\d{2}-\d{2}$/.test(item.at) ? null : new Date(item.at);
  // Mizaan 2.0 (#2): a market-move banner names its provider and as-of time.
  const stamp =
    flag("m2Ws1") && item.source
      ? stampTextM2({ source: item.source, asOf: item.at })
      : null;
  return (
    <aside
      aria-label={item.label}
      className="border-hairline bg-surface mb-6 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[8px] border px-4 py-2.5"
    >
      <span className="t-micro text-ink inline-flex items-center gap-2 font-medium">
        <span className="live-dot inline-block align-middle" aria-hidden />
        {item.label}
      </span>
      <Link
        href={item.href}
        className="text-ink hover:text-brand min-w-0 text-[14px] font-semibold"
      >
        {item.text}
      </Link>
      {stamp ? (
        <span className="text-ink-3 text-[12px]" data-volatile>
          {stamp}
        </span>
      ) : at && Number.isFinite(at.getTime()) ? (
        <time dateTime={item.at} className="text-ink-3 text-[12px]" data-volatile>
          {TIME.format(at)} Doha
        </time>
      ) : null}
    </aside>
  );
}
