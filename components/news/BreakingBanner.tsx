import Link from "next/link";
import type { BreakingItem } from "@/lib/news/breaking";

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
      {at && Number.isFinite(at.getTime()) ? (
        <time dateTime={item.at} className="text-ink-3 text-[12px]" data-volatile>
          {TIME.format(at)} Doha
        </time>
      ) : null}
    </aside>
  );
}
