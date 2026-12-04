import Link from "next/link";
import type { BreadcrumbItem } from "@/lib/seo";

/**
 * v3 Phase 6 B1 (`layoutV3`): the visible trail that matches each page's
 * BreadcrumbList JSON-LD. Server-rendered; the last item is the current page
 * (not a link) and is shortened so a long headline never wraps the trail.
 */
export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  if (items.length < 2) return null;
  return (
    <nav aria-label="Breadcrumb" className="mb-3 min-w-0">
      <ol className="text-ink-3 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 text-[12px]">
        {items.map((it, i) => {
          const last = i === items.length - 1;
          return (
            <li
              key={it.path}
              className={`flex items-center gap-1.5 ${last ? "min-w-0" : ""}`}
            >
              {i > 0 ? <span aria-hidden>/</span> : null}
              {last ? (
                <span aria-current="page" className="text-ink-2 max-w-[42ch] truncate">
                  {it.name}
                </span>
              ) : (
                <Link
                  href={it.path}
                  className="hover:text-ink underline-offset-2 hover:underline"
                >
                  {it.name}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
