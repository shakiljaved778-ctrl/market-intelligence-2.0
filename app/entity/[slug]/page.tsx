import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { StoryCard } from "@/components/news/StoryCard";
import { NoData } from "@/components/market/Provenance";
import { isExcluded } from "@/lib/curation/exclusions";
import { isEnglish } from "@/lib/curation/language";
import { dbEntity, dbStoriesForEntity } from "@/lib/db/queries/entities";
import {
  entityFromDictionaries,
  extractEntities,
  KIND_LABELS,
} from "@/lib/entities/extract";
import { flag } from "@/lib/flags";
import { readWire } from "@/lib/news/read";
import { canonical } from "@/lib/seo";

/**
 * v3 Phase 3 (part B, `contentV3`): everything Mizaan has published about one
 * company, central bank, institution, commodity or country. Current stories
 * come from the wire (matched by the same rules as the index); older coverage
 * from the entity index the cluster job keeps.
 */
type Params = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  const s = slug.toLowerCase();
  return (await dbEntity(s)) ?? entityFromDictionaries(s);
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const e = flag("contentV3") ? await load(slug) : null;
  if (!e) return { title: "Not found" };
  return {
    title: `${e.name} — news and coverage`,
    description: `Mizaan's stories about ${e.name}, newest first, each with its sources.`,
    alternates: { canonical: canonical(`/entity/${e.slug}`) },
  };
}

const DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export default async function EntityPage({ params }: Params) {
  if (!flag("contentV3")) notFound();
  const { slug } = await params;
  const entity = await load(slug);
  if (!entity) notFound();

  const wire = await readWire();
  const current = wire.filter((c) =>
    extractEntities({
      headline: c.sourceTitle ?? c.title,
      dek: c.dek,
      entities: c.entities,
      tickers: c.tickers,
    }).some((e) => e.slug === entity.slug),
  );
  const shown = new Set(current.map((c) => c.slug));
  const earlier = (await dbStoriesForEntity(entity.slug, 60))
    .filter((s) => !shown.has(s.storySlug))
    .filter((s) => isEnglish(s.title) && !isExcluded({ texts: [s.title] }))
    .slice(0, 30);

  return (
    <div className="pb-8">
      <div className="header-band bleed">
        <div className="mx-auto max-w-[1280px] px-4 py-8">
          <PageHeader
            kicker={KIND_LABELS[entity.kind] ?? entity.kind}
            title={entity.name}
            subtitle="Stories Mizaan has published that name it, newest first. Matched by fixed rules from each story's headline, summary and instruments."
            action={
              entity.ticker ? (
                <Link
                  href={`/quote/${entity.ticker}`}
                  className="btn btn-ghost text-[13px]"
                >
                  {entity.ticker} quote <span aria-hidden>→</span>
                </Link>
              ) : undefined
            }
          />
        </div>
      </div>

      <section aria-labelledby="entity-now" className="mt-8">
        <h2 id="entity-now" className="t-h3 font-editorial text-ink mb-3">
          Latest
        </h2>
        {current.length === 0 ? (
          <NoData>No current stories name {entity.name}.</NoData>
        ) : (
          <div className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
            {current.slice(0, 12).map((c) => (
              <StoryCard key={c.slug} cluster={c} variant="compact" />
            ))}
          </div>
        )}
      </section>

      {earlier.length > 0 ? (
        <section aria-labelledby="entity-earlier" className="mt-10">
          <h2 id="entity-earlier" className="t-h3 font-editorial text-ink mb-3">
            Earlier coverage
          </h2>
          <ul className="border-hairline divide-hairline divide-y border-t">
            {earlier.map((s) => (
              <li key={s.storySlug} className="flex gap-4 py-2.5">
                <time
                  dateTime={s.eventTime}
                  className="tnum text-ink-3 w-24 shrink-0 text-[12px]"
                >
                  {DATE.format(new Date(s.eventTime))}
                </time>
                <Link
                  href={`/news/${s.storySlug}`}
                  className="text-ink hover:text-brand text-[14px] leading-snug"
                >
                  {s.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
