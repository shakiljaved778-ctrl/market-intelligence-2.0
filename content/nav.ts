import { flag } from "@/lib/flags";

/**
 * Primary navigation (global repositioning Phase 5, brief §7.2):
 * Markets · Global · Middle East (Qatar, UAE, Saudi, Region) · Economy ·
 * Companies · Energy · Banking & Finance · Deals (PE, IB, VC) · Tech & AI ·
 * Sports · Analysis · Data — plus More (the wire, every section), so every
 * page the old navigation reached is still one click away. Links only point
 * at existing or new pages; no URL changes.
 */
export interface NavLink {
  href: string;
  label: string;
}
export interface NavItem extends NavLink {
  children?: NavLink[];
}

export function primaryNav(): NavItem[] {
  return [
    { href: "/markets", label: "Markets" },
    { href: "/region/global", label: "Global" },
    {
      href: "/region/middle-east",
      label: "Middle East",
      children: [
        { href: "/region/qatar", label: "Qatar" },
        { href: "/region/uae", label: "UAE" },
        { href: "/region/saudi", label: "Saudi Arabia" },
        { href: "/region/middle-east", label: "Rest of the region" },
        { href: "/region/gcc", label: "All GCC news" },
      ],
    },
    { href: "/economy", label: "Economy" },
    { href: "/sector/companies", label: "Companies" },
    { href: "/sector/energy", label: "Energy" },
    { href: "/sector/banking", label: "Banking & Finance" },
    {
      href: "/deals",
      label: "Deals",
      children: [
        { href: "/news/section/privateequity", label: "Private Equity" },
        { href: "/news/section/ibanking", label: "Investment Banking" },
        { href: "/news/section/venture", label: "Venture Capital" },
        { href: "/deals", label: "All deals" },
      ],
    },
    { href: "/news/section/technology", label: "Tech & AI" },
    { href: "/news/section/sports", label: "Sports" },
    { href: "/analysis", label: "Analysis" },
    {
      href: "/markets/screener",
      label: "Data",
      children: [
        { href: "/markets", label: "Markets overview" },
        { href: "/markets/screener", label: "Screener" },
        { href: "/economy", label: "Economic indicators" },
        { href: "/economy/calendar", label: "Economic calendar" },
        ...(flag("calendar") ? [{ href: "/calendar", label: "Earnings & IPOs" }] : []),
        // v3 Phase 2 data pages (404 while dataV3 is off).
        ...(flag("dataV3")
          ? [
              { href: "/data", label: "All data" },
              { href: "/markets/gcc", label: "GCC markets" },
              { href: "/markets/fx", label: "Currencies" },
              { href: "/markets/commodities", label: "Commodities" },
              { href: "/markets/rates", label: "Rates" },
              { href: "/markets/crypto", label: "Crypto" },
              { href: "/data/economy", label: "Economies" },
              { href: "/data/calendar", label: "Earnings & IPO calendar" },
            ]
          : []),
      ],
    },
    {
      href: "/sections",
      label: "More",
      children: [
        { href: "/news", label: "The wire" },
        { href: "/sections", label: "All sections" },
        { href: "/briefing", label: "Briefings" },
        { href: "/videos", label: "Videos" },
      ],
    },
  ];
}
