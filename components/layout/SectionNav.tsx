import Link from "next/link";
import { megaMenu, primaryNav, type MegaGroup } from "@/content/nav";
import { flag } from "@/lib/flags";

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
        {items.map((i, idx) => {
          // v3 Phase 6 B1 (layoutV3): Markets and Data open a grouped panel.
          const mega = flag("layoutV3") ? megaMenu(i.label) : null;
          return (
            <li key={i.label} className="relative">
              {mega ? (
                <MegaPanel
                  label={i.label}
                  groups={mega}
                  alignRight={idx > items.length / 2}
                />
              ) : i.children ? (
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
          );
        })}
      </ul>
    </nav>
  );
}

/** A dropdown panel of grouped links with one-line descriptions (native <details>). */
function MegaPanel({
  label,
  groups,
  alignRight,
}: {
  label: string;
  groups: MegaGroup[];
  alignRight: boolean;
}) {
  return (
    <details className="group">
      <summary className="text-ink-2 hover:text-ink flex min-h-[40px] cursor-pointer list-none items-center gap-1 px-2 text-[13px] whitespace-nowrap [&::-webkit-details-marker]:hidden">
        {label}
        <span
          aria-hidden
          className="text-ink-4 text-[10px] transition-transform group-open:rotate-180"
        >
          ▾
        </span>
      </summary>
      <div
        className={`border-hairline bg-surface absolute top-full z-50 grid w-[min(640px,90vw)] gap-6 rounded-[8px] border p-4 shadow-sm ${
          groups.length > 1 ? "grid-cols-2" : "grid-cols-1"
        } ${alignRight ? "right-0" : "left-0"}`}
      >
        {groups.map((g) => (
          <div key={g.title}>
            <p className="t-micro text-ink-3 mb-2 tracking-[0.12em] uppercase">
              {g.title}
            </p>
            <ul>
              {g.links.map((l) => (
                <li key={`${l.href}-${l.label}`}>
                  <Link
                    href={l.href}
                    className="hover:bg-surface-2 block rounded-[6px] px-2 py-1.5"
                  >
                    <span className="text-ink block text-[13px] font-medium">
                      {l.label}
                    </span>
                    <span className="text-ink-3 block text-[12px] leading-snug">
                      {l.description}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </details>
  );
}
