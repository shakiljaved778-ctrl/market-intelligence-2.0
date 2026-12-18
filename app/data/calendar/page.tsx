import Link from "next/link";
import { notFound } from "next/navigation";
import { DataShell } from "@/components/data/DataShell";
import { DataBlock, GapList } from "@/components/data/LevelList";
import { NoData } from "@/components/market/Provenance";
import { calendarEvents } from "@/lib/data/calendar";
import { flag } from "@/lib/flags";
import { readCalendars } from "@/lib/market/calendar";
import { formatAsOf } from "@/lib/market/provenance";
import { pageMeta } from "@/lib/seo";
import { ReleaseList } from "@/components/data/ReleaseList";
import { readReleases } from "@/lib/providers/release-calendar";

export const metadata = pageMeta(
  "/data/calendar",
  "Calendar — earnings and IPOs",
  "Upcoming earnings from the companies Mizaan covers and upcoming US IPOs, by date, with a calendar file to add them to your own calendar.",
);

const DATE = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export default async function DataCalendarPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!flag("dataV3")) notFound();
  const sp = await searchParams;
  const kind = sp.kind === "earnings" || sp.kind === "ipo" ? sp.kind : null;
  const now = Date.now();
  const cal = await readCalendars(now).catch(() => null);
  const releases = flag("m2Ws5") ? await readReleases().catch(() => null) : undefined;
  const events = calendarEvents(cal, new Date(now).toISOString().slice(0, 10)).filter(
    (e) => !kind || e.kind === kind,
  );
  const byDate = new Map<string, typeof events>();
  for (const e of events) byDate.set(e.date, [...(byDate.get(e.date) ?? []), e]);
  const filters: [string | null, string][] = [
    [null, "All"],
    ["earnings", "Earnings"],
    ["ipo", "IPOs"],
  ];
  return (
    <DataShell
      kicker="data · calendar"
      title="Calendar"
      subtitle="Company earnings and US IPOs from Finnhub. Dates can move; each company's own announcement is the final word."
      current="/data/calendar"
    >
      <div className="mt-6 flex flex-wrap items-center gap-2 text-[12px]">
        {filters.map(([k, label]) => (
          <Link
            key={label}
            href={k ? `/data/calendar?kind=${k}` : "/data/calendar"}
            aria-current={kind === k ? "page" : undefined}
            className={`border-hairline rounded-full border px-3 py-1 ${kind === k ? "bg-brand-soft text-brand" : "text-ink-2 hover:text-brand"}`}
          >
            {label}
          </Link>
        ))}
        <a href="/data/calendar.ics" className="text-brand ml-auto" download>
          Add to calendar (.ics)
        </a>
      </div>
      {/* Mizaan 2.0 (§8.5): official release and rate-decision dates. */}
      {releases !== undefined ? (
        <DataBlock
          id="cal-releases"
          title="Economic releases · next 7 days"
          note={
            releases
              ? `BLS, BEA, Federal Reserve and ECB schedules · checked ${formatAsOf(releases.fetchedAt) ?? ""}`
              : undefined
          }
        >
          <ReleaseList stored={releases} now={now} />
          <p className="text-ink-3 mt-3 text-[11px]">
            Dates and times from each agency&rsquo;s own published schedule. Gulf
            statistics offices (Qatar PSA, Saudi GASTAT, the UAE central bank) do not
            publish a machine-readable calendar yet.
          </p>
        </DataBlock>
      ) : null}
      <DataBlock
        id="cal-list"
        title="Coming up"
        note={cal ? `Finnhub · checked ${formatAsOf(cal.fetchedAt) ?? ""}` : undefined}
      >
        {events.length === 0 ? (
          <NoData>
            {cal
              ? "Nothing scheduled in the stored calendar for this filter."
              : flag("m2Ws1")
                ? "The calendar is coming soon."
                : "The calendar appears here once the data job has stored it."}
          </NoData>
        ) : (
          <ol className="space-y-5">
            {[...byDate.entries()].map(([date, list]) => (
              <li key={date}>
                <h3 className="t-micro text-ink-3 mb-1">
                  <time dateTime={date}>
                    {DATE.format(new Date(`${date}T00:00:00Z`))}
                  </time>
                </h3>
                <ul className="border-hairline bg-surface rounded-[8px] border px-4">
                  {list.map((e) => (
                    <li
                      key={e.uid}
                      className="border-hairline border-b py-2.5 last:border-0"
                    >
                      <span className="t-micro text-ink-3 mr-2">
                        {e.kind === "ipo" ? "IPO" : "Earnings"}
                      </span>
                      {e.href ? (
                        <Link
                          href={e.href}
                          className="text-ink hover:text-brand text-[13px] font-medium"
                        >
                          {e.title}
                        </Link>
                      ) : (
                        <span className="text-ink text-[13px] font-medium">
                          {e.title}
                        </span>
                      )}
                      {e.detail ? (
                        <span className="text-ink-3 block text-[11px]">{e.detail}</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
        <GapList
          gaps={[
            {
              name: "Economic data releases with consensus forecasts",
              reason: "Need a licensed calendar Mizaan does not hold",
            },
            {
              name: "Gulf IPOs and earnings dates",
              reason: "Need exchange disclosure feeds Mizaan does not take yet",
            },
          ]}
        />
      </DataBlock>
    </DataShell>
  );
}
