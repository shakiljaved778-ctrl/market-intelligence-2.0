import Link from "next/link";
import { notFound } from "next/navigation";
import { DataShell } from "@/components/data/DataShell";
import { flag } from "@/lib/flags";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta(
  "/data",
  "Data — markets, economies and calendars",
  "Mizaan's market and economic data in one place: currencies, commodities, rates, crypto, Gulf markets, country dashboards, earnings, IPOs and deals.",
);

const PAGES: { href: string; title: string; text: string }[] = [
  {
    href: "/markets/gcc",
    title: "GCC markets",
    text: "Gulf exchanges, economies and currency pegs.",
  },
  {
    href: "/markets/fx",
    title: "Currencies",
    text: "Majors, emerging markets and Gulf pegs.",
  },
  {
    href: "/markets/commodities",
    title: "Commodities",
    text: "Oil, gas, LNG, metals and grains.",
  },
  {
    href: "/markets/rates",
    title: "Rates",
    text: "The Treasury curve and central bank rates.",
  },
  {
    href: "/markets/crypto",
    title: "Crypto",
    text: "The largest digital assets Mizaan tracks.",
  },
  {
    href: "/data/economy",
    title: "Economies",
    text: "GDP, inflation, jobs and current accounts by country.",
  },
  {
    href: "/data/calendar",
    title: "Calendar",
    text: "Upcoming earnings and IPOs, with a calendar file.",
  },
  {
    href: "/data/earnings",
    title: "Earnings",
    text: "Upcoming reports and last week's results against estimates.",
  },
  {
    href: "/data/ipos",
    title: "IPOs",
    text: "US listings from the past week and the month ahead.",
  },
  {
    href: "/deals",
    title: "Deals",
    text: "Private equity, M&A, IPOs and funding rounds.",
  },
  {
    href: "/markets/screener",
    title: "Screener",
    text: "Filter the instruments Mizaan prices.",
  },
];

export default function DataHubPage() {
  if (!flag("dataV3")) notFound();
  return (
    <DataShell
      kicker="data"
      title="Data"
      subtitle="Every figure on these pages comes from a named source with its date. Where Mizaan has no licensed or free source, the page says so instead of showing a number."
      current="/data"
    >
      <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {PAGES.map((p) => (
          <li key={p.href}>
            <Link
              href={p.href}
              className="card hover:bg-surface-2 block p-5 transition-colors"
            >
              <span className="text-ink block text-[15px] font-semibold">
                {p.title}
              </span>
              <span className="text-ink-3 mt-1 block text-[13px]">{p.text}</span>
            </Link>
          </li>
        ))}
      </ul>
    </DataShell>
  );
}
