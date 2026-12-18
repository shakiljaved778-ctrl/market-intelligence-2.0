import Link from "next/link";
import { Prose } from "@/components/layout/Prose";
import { NewsletterSignup } from "@/components/news/NewsletterSignup";
import { pageMeta } from "@/lib/seo";
import { NEWSLETTER_NAME } from "@/lib/newsletter";
import { buildBriefing, recentBriefingDates } from "@/lib/briefing";
import { formatAstDate } from "@/lib/format/datetime";
import { flag } from "@/lib/flags";
import { connection } from "next/server";
import { briefEntries } from "@/lib/briefing-body";
import { BriefEntries } from "@/components/news/BriefEntries";

export const metadata = pageMeta(
  "/briefing",
  `${NEWSLETTER_NAME} archive`,
  `The ${NEWSLETTER_NAME} archive — the ranked stories that mattered each trading morning.`,
);

export default async function BriefingIndexPage() {
  // Mizaan 2.0 (#27): render per request. Without this the page was built once,
  // with no stories, and kept saying "No briefings are available yet".
  const m2 = flag("m2Ws1");
  if (m2) await connection();
  // List only dates that actually have a briefing (stories in their window).
  const candidates = recentBriefingDates(new Date(), 10);
  const built = await Promise.all(candidates.map((d) => buildBriefing(d)));
  const withStories = built.filter((b) => b.topStories.length > 0);
  const dates = withStories.map((b) => b.date);
  const latest = m2 ? (withStories[0] ?? null) : null;
  // Mizaan 2.0 (§8.7): the latest briefing in full on the archive page.
  const latestEntries =
    latest && flag("m2Ws5")
      ? await briefEntries(latest.topStories.map((s) => s.slug))
      : [];
  return (
    <Prose eyebrow="daily archive" title={`${NEWSLETTER_NAME} archive`}>
      <p>
        Each trading morning&rsquo;s briefing: the ranked stories published in the 24
        hours before 07:00 Doha time.
      </p>
      {flag("globalV2") ? (
        <p>
          Also: the <Link href="/briefing/evening">Evening Wrap</Link> (US session, oil
          and FX, and the day&rsquo;s stories) and the{" "}
          <Link href="/briefing/outlook">Weekly Outlook</Link> (the week&rsquo;s
          earnings and IPOs), both built from stored data.
        </p>
      ) : null}
      {latest ? (
        <section aria-labelledby="latest-brief-heading" className="not-prose my-6">
          <h2 id="latest-brief-heading" className="t-h3 font-editorial text-ink">
            Latest: {formatAstDate(`${latest.date}T06:00:00.000Z`)}
          </h2>
          {latestEntries.length > 0 ? (
            <div className="mt-4">
              <BriefEntries entries={latestEntries} />
            </div>
          ) : null}
          <ol
            hidden={latestEntries.length > 0}
            className="text-ink-2 mt-3 list-decimal space-y-2 pl-5 text-[15px]"
          >
            {latest.topStories.map((s) => (
              <li key={s.slug}>
                <Link href={`/news/${s.slug}`} className="hover:text-brand">
                  {s.title}
                </Link>{" "}
                <span className="text-ink-3 text-[12px]">
                  · {s.sourceCount} {s.sourceCount === 1 ? "source" : "sources"}
                </span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-[13px]">
            <Link href={`/briefing/${latest.date}`} className="text-brand">
              Read the full briefing →
            </Link>
          </p>
        </section>
      ) : null}
      {dates.length === 0 ? (
        <p>
          {m2
            ? "The first briefing appears here after 07:00 Doha time."
            : "No briefings are available yet."}
        </p>
      ) : null}
      <ul>
        {dates.map((d) => (
          <li key={d}>
            <Link href={`/briefing/${d}`}>{formatAstDate(`${d}T06:00:00.000Z`)}</Link>
          </li>
        ))}
      </ul>
      <div className="not-prose mt-6 max-w-[46ch]">
        <NewsletterSignup source="briefing-archive" />
      </div>
    </Prose>
  );
}
