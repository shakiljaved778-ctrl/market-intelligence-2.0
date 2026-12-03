import Link from "next/link";
import { PageHeader } from "@/components/layout/PageHeader";

/** v3 Phase 2 (`dataV3`): the header band and sibling links shared by the data dashboards. */
const LINKS = [
  { href: "/markets", label: "Overview" },
  { href: "/markets/gcc", label: "GCC" },
  { href: "/markets/fx", label: "FX" },
  { href: "/markets/commodities", label: "Commodities" },
  { href: "/markets/rates", label: "Rates" },
  { href: "/markets/crypto", label: "Crypto" },
  { href: "/data/economy", label: "Economies" },
  { href: "/data/calendar", label: "Calendar" },
];

export function DataShell({
  kicker,
  title,
  subtitle,
  current,
  children,
}: {
  kicker: string;
  title: string;
  subtitle: string;
  current: string;
  children: React.ReactNode;
}) {
  return (
    <div className="pb-4">
      <div className="header-band bleed">
        <div className="mx-auto max-w-[1280px] px-4 py-8">
          <PageHeader kicker={kicker} title={title} subtitle={subtitle} />
        </div>
      </div>
      <nav aria-label="Market data pages" className="mt-6 flex flex-wrap gap-2">
        {LINKS.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={l.href === current ? "page" : undefined}
            className={`border-hairline rounded-full border px-3 py-1 text-[12px] ${
              l.href === current
                ? "bg-brand-soft text-brand"
                : "text-ink-2 hover:text-brand"
            }`}
          >
            {l.label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
