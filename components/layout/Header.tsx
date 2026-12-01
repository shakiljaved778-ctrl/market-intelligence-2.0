import Link from "next/link";
import type { DisplayCurrency } from "@/lib/currency/peg";
import type { ThemePref } from "@/lib/theme/theme";
import { CurrencyToggle } from "./CurrencyToggle";
import { ThemeToggle } from "./ThemeToggle";
import { CommandPalette } from "./CommandPalette";
import { MarketStatus } from "./MarketStatus";
import { HeaderShrink } from "./HeaderShrink";
import { Wordmark } from "@/components/ui/Wordmark";
import { flag } from "@/lib/flags";

const NAV = [
  { href: "/markets", label: "Markets" },
  { href: "/news", label: "Wire" },
  { href: "/sections", label: "Sections" },
  { href: "/economy", label: "Economy" },
  { href: "/methodology", label: "Methodology" },
];

/**
 * Navigation v2 (pre-launch brief §6.5; behind NEXT_PUBLIC_FLAG_NAV_V2). Every
 * existing URL keeps working: Sections lives on as "More", Methodology stays
 * in the footer. "Deals" appears only when the Deals flag is also on.
 */
function navItems(): { href: string; label: string; wide?: boolean }[] {
  if (!flag("navV2")) return NAV;
  return [
    { href: "/markets", label: "Markets" },
    { href: "/news", label: "Wire" },
    { href: "/economy", label: "Economy" },
    ...(flag("deals") ? [{ href: "/deals", label: "Deals" }] : []),
    // Shown from 1280 px; below that "More" (/sections) reaches them.
    { href: "/news/section/technology", label: "Tech & AI", wide: true },
    { href: "/news?region=gcc", label: "GCC", wide: true },
    { href: "/news/section/sports", label: "Sports", wide: true },
    { href: "/sections", label: "More" },
  ];
}

/**
 * Site header. The colour-blind-safe control used to sit here as an unlabelled
 * "CB" button; it now lives, with a full text label, in the footer's "Display"
 * row on every screen size, which also keeps the phone header inside the
 * viewport.
 */
export function Header({
  currency,
  themePref,
}: {
  currency: DisplayCurrency;
  themePref: ThemePref;
}) {
  return (
    <header className="border-hairline bg-bg/85 sticky top-0 z-40 border-b backdrop-blur">
      <HeaderShrink />
      <div className="header-bar mx-auto flex max-w-[1320px] items-center gap-4 px-4">
        {/* Wordmark: balance-beam mark (◆ pivot) + serif name + small-caps tag. */}
        <Link href="/" aria-label="Mizaan Intelligence home" className="shrink-0">
          <Wordmark />
        </Link>

        {/* Pill nav with mono labels — chrome, not data (desktop). With the
            global repositioning on, the section bar below the header
            (SectionNav) is the primary navigation instead. */}
        {flag("globalV2") ? null : (
          <nav
            aria-label="Primary"
            className="pill border-line bg-surface ml-2 hidden items-center border p-1 lg:flex"
          >
            {navItems().map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`pill text-text-mid hover:bg-raised hover:text-text-hi px-3 py-1.5 font-mono text-[12px] font-semibold whitespace-nowrap transition-colors ${"wide" in item && item.wide ? "hidden xl:inline-block" : ""}`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        )}

        <div className="ml-auto flex items-center gap-2">
          <MarketStatus />
          <CommandPalette />
          <CurrencyToggle current={currency} />
          <ThemeToggle pref={themePref} />
        </div>
      </div>
      {/* On phones the primary nav is the bottom tab bar (MobileTabBar); the
          command palette reaches every section and page. */}
    </header>
  );
}
