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

/**
 * v3 Phase 6 B1 (`layoutV3`, brief §11.5): the Markets and Data menus as
 * grouped panels with a one-line description per page. Descriptions are taken
 * from each page's own header, so the menu claims nothing the page does not
 * say. Only pages that exist under the current flags are listed.
 */
export interface MegaLink extends NavLink {
  description: string;
}
export interface MegaGroup {
  title: string;
  links: MegaLink[];
}

export function megaMenu(label: string): MegaGroup[] | null {
  const data = flag("dataV3");
  if (label === "Markets") {
    return [
      {
        title: "Markets",
        links: [
          {
            href: "/markets",
            label: "Markets overview",
            description:
              "Session hours, the largest moves, sectors, FX, energy and crypto.",
          },
          {
            href: "/markets/screener",
            label: "Screener",
            description: "Filter the instruments Mizaan prices.",
          },
          ...(data
            ? [
                {
                  href: "/markets/gcc",
                  label: "GCC markets",
                  description: "Gulf exchanges, economies and currency pegs.",
                },
              ]
            : []),
        ],
      },
      ...(data
        ? [
            {
              title: "Asset classes",
              links: [
                {
                  href: "/markets/fx",
                  label: "Currencies",
                  description: "Majors, emerging markets and Gulf pegs.",
                },
                {
                  href: "/markets/commodities",
                  label: "Commodities",
                  description: "Oil, gas, LNG, metals and grains.",
                },
                {
                  href: "/markets/rates",
                  label: "Rates",
                  description: "The Treasury curve and central bank rates.",
                },
                {
                  href: "/markets/crypto",
                  label: "Crypto",
                  description: "The largest digital assets Mizaan tracks.",
                },
              ],
            },
          ]
        : []),
    ];
  }
  if (label === "Data") {
    return [
      {
        title: "Economy",
        links: [
          {
            href: "/economy",
            label: "Economic indicators",
            description: "Official statistics from FRED and the World Bank.",
          },
          {
            href: "/economy/calendar",
            label: "Economic calendar",
            description: "Scheduled macro releases and central-bank decisions.",
          },
          ...(data
            ? [
                {
                  href: "/data/economy",
                  label: "Economies",
                  description: "GDP, inflation, jobs and current accounts by country.",
                },
              ]
            : []),
        ],
      },
      {
        title: "Companies",
        links: [
          ...(data
            ? [
                {
                  href: "/data/earnings",
                  label: "Earnings",
                  description:
                    "Upcoming reports and last week's results against estimates.",
                },
                {
                  href: "/data/ipos",
                  label: "IPOs",
                  description: "US listings from the past week and the month ahead.",
                },
                {
                  href: "/data/calendar",
                  label: "Earnings & IPO calendar",
                  description: "Upcoming earnings and IPOs, with a calendar file.",
                },
              ]
            : flag("calendar")
              ? [
                  {
                    href: "/calendar",
                    label: "Earnings & IPOs",
                    description:
                      "Earnings for the companies Mizaan covers, and recent IPOs.",
                  },
                ]
              : []),
          {
            href: "/deals",
            label: "Deals",
            description: "Private equity, M&A, IPOs and funding rounds.",
          },
          {
            href: "/markets/screener",
            label: "Screener",
            description: "Filter the instruments Mizaan prices.",
          },
        ],
      },
      ...(data
        ? [
            {
              title: "All data",
              links: [
                {
                  href: "/data",
                  label: "Data hub",
                  description: "Every data page in one place.",
                },
              ],
            },
          ]
        : []),
    ];
  }
  return null;
}
