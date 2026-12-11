import Link from "next/link";
import { notFound } from "next/navigation";
import { Prose } from "@/components/layout/Prose";
import { flag } from "@/lib/flags";
import { readCalendars } from "@/lib/market/calendar";
import { instrumentBySymbol } from "@/content/instruments";
import { readWire } from "@/lib/news/read";
import { formatAsOf } from "@/lib/market/provenance";
import { pageMeta } from "@/lib/seo";
import { weeklyOutlook } from "@/lib/wraps";
import { briefEntries } from "@/lib/briefing-body";
import { BriefEntries } from "@/components/news/BriefEntries";
import { ReleaseList } from "@/components/data/ReleaseList";
import { readReleases } from "@/lib/providers/release-calendar";

export const metadata = pageMeta(
  "/briefing/outlook",
  "Weekly Outlook",
  "The week ahead from stored calendars: earnings for the companies Mizaan covers, IPOs, and last week's stories to follow.",
);

export const dynamic = "force-dynamic";

const dateLabel = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

/**
 * Weekly Outlook (global repositioning §6.3; owner decision 2026-11-30:
 * stored data, no AI). Calendar entries are the provider's, as stored by the
 * macro job; nothing is estimated or added.
 */
export default async function WeeklyOutlookPage() {
  if (!flag("globalV2")) notFound();
  const now = Date.now();
  const [calendar, wire] = await Promise.all([
    readCalendars(now).catch(() => null),
    readWire(),
  ]);
  const o = weeklyOutlook(wire, calendar, now);
  // Mizaan 2.0 (§8.5, §8.7): the week's official releases and last week's
  // stories in full (no AI text on this page).
  const m2 = flag("m2Ws5");
  const [releases, lastWeek] = m2
    ? await Promise.all([
        readReleases().catch(() => null),
        briefEntries(o.lastWeek.map((s) => s.slug)),
      ])
    : [undefined, []];
  const stamp = o.calendarFetchedAt
    ? `Source Finnhub · fetched ${formatAsOf(o.calendarFetchedAt)}`
    : null;

  return (
    <Prose
      eyebrow="weekly outlook"
      title={`Weekly Outlook · week of ${dateLabel(o.weekOf)}`}
      updated={`${new Date(now).toLocaleString("en-GB", { timeZone: "Asia/Qatar", dateStyle: "medium", timeStyle: "short" })} Doha`}
    >
      <p>
        The week ahead from Mizaan&rsquo;s stored calendars and last week&rsquo;s ranked
        stories. No AI text and no estimates of our own.
      </p>

      <h2>Earnings this week</h2>
      {o.earnings === null ? (
        <p className="text-text-low">The earnings calendar is not available yet.</p>
      ) : o.earnings.length === 0 ? (
        <p className="text-text-low">
          None of the companies Mizaan covers reports in the next seven days.
        </p>
      ) : (
        <ul>
          {o.earnings.map((e) => (
            <li key={`${e.symbol}-${e.date}`}>
              {dateLabel(e.date)} · <Link href={`/quote/${e.symbol}`}>{e.symbol}</Link>{" "}
              {instrumentBySymbol(e.symbol)?.name ?? ""}
            </li>
          ))}
        </ul>
      )}

      <h2>IPOs this week</h2>
      {o.ipos === null ? (
        <p className="text-text-low">The IPO calendar is not available yet.</p>
      ) : o.ipos.length === 0 ? (
        <p className="text-text-low">No IPOs are listed for the next seven days.</p>
      ) : (
        <ul>
          {o.ipos.map((i) => (
            <li key={`${i.symbol ?? i.name}-${i.date}`}>
              {dateLabel(i.date)} · {i.name ?? i.symbol}
              {i.exchange ? (
                <span className="text-text-low"> · {i.exchange}</span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {stamp ? <p className="text-text-low text-[12px]">{stamp}</p> : null}

      <h2>Central banks, data and GCC events</h2>
      {releases !== undefined ? (
        <>
          <ReleaseList stored={releases} now={now} />
          <p className="text-text-low text-[12px]">
            US and euro-area dates from the BLS, BEA, Federal Reserve and ECB schedules.
            Gulf statistics offices do not publish a machine-readable calendar yet.
          </p>
        </>
      ) : null}
      <p className="text-text-low" hidden={releases !== undefined}>
        Mizaan does not yet have a licensed economic calendar, so scheduled data
        releases, central-bank meetings and GCC events are not listed here. See the{" "}
        <Link href="/economy/calendar">economic calendar</Link> page.
      </p>

      <h2>Last week&rsquo;s stories to follow</h2>
      {o.lastWeek.length === 0 ? (
        <p className="text-text-low">No ranked stories from the past week.</p>
      ) : lastWeek.length > 0 ? (
        <BriefEntries entries={lastWeek} ai={false} />
      ) : (
        <ol>
          {o.lastWeek.map((s) => (
            <li key={s.slug}>
              <Link href={`/news/${s.slug}`}>{s.title}</Link>{" "}
              <span className="text-text-low">
                · {s.sourceCount} {s.sourceCount === 1 ? "source" : "sources"}
              </span>
            </li>
          ))}
        </ol>
      )}
      <p className="text-text-low text-[12px]">
        US listings from the provider&rsquo;s calendar. Stories selected by the content
        mix. Informational only, not investment advice. See also the{" "}
        <Link href="/briefing/evening">evening wrap</Link>.
      </p>
    </Prose>
  );
}
