import Link from "next/link";
import { primaryNav } from "@/content/nav";

/**
 * Section bar under the header (global repositioning §7.2). Desktop: one row,
 * with Middle East, Deals, Data and More as dropdowns (native <details>, so
 * they work without JavaScript). Phones: the same row scrolls sideways and the
 * dropdown parents link to their landing page; the bottom tab bar and the
 * command palette are unchanged.
 */
export function SectionNav() {
  const items = primaryNav();
  return (
    <nav aria-label="Sections" className="border-hairline bg-surface border-b">
      {/* Phones and tablets: a scrolling row of plain links. */}
      <ul className="mx-auto flex max-w-[1320px] gap-1 overflow-x-auto px-2 py-1.5 lg:hidden">
        {items
          .flatMap((i) => [
            i,
            ...(i.label === "Middle East" ? (i.children ?? []).slice(0, 3) : []),
          ])
          .map((i) => (
            <li key={`${i.href}-${i.label}`} className="shrink-0">
              <Link
                href={i.href}
                className="text-ink-2 hover:text-ink inline-flex min-h-[36px] items-center px-2.5 text-[13px] whitespace-nowrap"
              >
                {i.label}
              </Link>
            </li>
          ))}
      </ul>
      {/* Desktop: one row with dropdowns. */}
      <ul className="mx-auto hidden max-w-[1320px] items-center justify-between px-4 lg:flex">
        {items.map((i) => (
          <li key={i.label} className="relative">
            {i.children ? (
              <details className="group">
                <summary className="text-ink-2 hover:text-ink flex min-h-[40px] cursor-pointer list-none items-center gap-1 px-2 text-[13px] whitespace-nowrap [&::-webkit-details-marker]:hidden">
                  {i.label}
                  <span
                    aria-hidden
                    className="text-ink-4 text-[10px] transition-transform group-open:rotate-180"
                  >
                    ▾
                  </span>
                </summary>
                <ul className="border-hairline bg-surface absolute top-full left-0 z-50 min-w-[200px] rounded-[8px] border py-1 shadow-sm">
                  {i.children.map((c) => (
                    <li key={`${c.href}-${c.label}`}>
                      <Link
                        href={c.href}
                        className="text-ink-2 hover:bg-surface-2 hover:text-ink block px-3 py-2 text-[13px]"
                      >
                        {c.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            ) : (
              <Link
                href={i.href}
                className="text-ink-2 hover:text-ink flex min-h-[40px] items-center px-2 text-[13px] whitespace-nowrap"
              >
                {i.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
