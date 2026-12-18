import Link from "next/link";
import { CoverArt } from "@/components/news/CoverArt";
import { StoryCard } from "@/components/news/StoryCard";
import { SectionTag } from "@/components/news/SectionTag";
import { VideoCard } from "@/components/video/VideoCard";
import { Bars } from "@/components/market/MarketBoard";
import { storyAgeLabel } from "@/lib/curation/freshness";
import { COVER_SIZES } from "@/lib/news/images";
import type { EditorsPick } from "@/lib/news/desks";
import type { WireCluster } from "@/lib/news/read";
import type { BarSet } from "@/lib/market/market-board";
import type { VideoItem } from "@/lib/videos/read";

/**
 * Front page enhancement, Phase 3 (m3Desks, m3Video): Editor's Picks, the
 * Tech & AI desk and a single-video place. Server components; the video
 * player loads only when the reader presses play (VideoCard).
 */

function Head({
  id,
  title,
  href,
  link,
  note,
}: {
  id: string;
  title: string;
  href?: string;
  link?: string;
  note?: string;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <h2 id={id} className="t-h3 font-editorial text-ink">
        {title}
      </h2>
      {href ? (
        <Link href={href} className="text-brand text-[12px] whitespace-nowrap">
          {link ?? "More"} <span aria-hidden>→</span>
        </Link>
      ) : null}
      {note ? <p className="text-ink-3 w-full text-[12px]">{note}</p> : null}
    </div>
  );
}

const DESK_LABEL = {
  macro: "Global macro",
  deals: "Deals and IPOs",
  gulf: "The Gulf",
  tech: "Technology",
} as const;

function PickCard({ pick }: { pick: EditorsPick }) {
  const c = pick.cluster;
  const sub = c.subheadline?.text ?? null;
  return (
    <Link
      href={`/news/${c.slug}`}
      className="card group hover:bg-surface-2 flex flex-col overflow-hidden transition-colors"
    >
      <div className="border-hairline bg-surface aspect-[4/3] w-full overflow-hidden border-b">
        <CoverArt
          section={c.section}
          seed={c.slug}
          imageUrl={c.imageUrl}
          alt={c.imageAlt}
          label={!c.imageUrl}
          sizes={COVER_SIZES.card}
          className="h-full w-full"
        />
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="mb-2 flex items-center gap-2 text-[12px]">
          <SectionTag section={c.section} region={c.region} />
          {pick.desk ? (
            <span className="text-ink-3">{DESK_LABEL[pick.desk]}</span>
          ) : null}
        </div>
        <h3 className="story-title text-ink line-clamp-3 font-sans text-[19px] leading-snug font-bold tracking-tight underline-offset-2 group-hover:underline">
          {c.title}
        </h3>
        {sub ? (
          <p className="text-ink-2 mt-2.5 line-clamp-2 font-sans text-[15px] leading-snug font-medium">
            {sub}
          </p>
        ) : null}
        {c.whyItMatters ? (
          <p className="text-ink-2 mt-2 text-[13px] leading-snug">
            <span className="text-ink font-semibold">Why it matters:</span>{" "}
            {c.whyItMatters}{" "}
            <span className="text-ink-3 text-[11px]">(AI-written summary)</span>
          </p>
        ) : null}
        <p className="text-ink-3 mt-auto flex gap-2 pt-3 text-[11px]">
          <span className="text-signal-strong tnum">
            {c.sourceCount} {c.sourceCount === 1 ? "source" : "sources"}
          </span>
          <span aria-hidden>·</span>
          <span>{storyAgeLabel(c.section, c.eventTime)}</span>
        </p>
      </div>
    </Link>
  );
}

export function EditorsPicksBlock({ picks }: { picks: EditorsPick[] }) {
  if (picks.length === 0) return null;
  return (
    <section
      aria-labelledby="m3-picks-h"
      className="border-hairline mt-12 mb-10 border-t pt-8"
    >
      <Head
        id="m3-picks-h"
        title="Editor's Picks"
        note="Chosen by Mizaan's ranking rules, with editor overrides."
      />
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {picks.map((p) => (
          <PickCard key={p.cluster.slug} pick={p} />
        ))}
      </div>
    </section>
  );
}

export function TechDesk({
  stories,
  chips,
  when,
}: {
  stories: WireCluster[];
  chips: BarSet;
  when?: string | null;
}) {
  if (stories.length === 0) return null;
  const [lead, ...rest] = stories;
  return (
    <section
      aria-labelledby="m3-tech-h"
      className="border-hairline mb-10 border-t pt-8"
    >
      <Head
        id="m3-tech-h"
        title="Tech & AI"
        href="/news/section/technology"
        link="All Tech & AI"
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <StoryCard cluster={lead!} variant="card" />
        </div>
        {rest.length > 0 ? (
          <div className="lg:col-span-4">
            <ul className="divide-hairline divide-y">
              {rest.map((c) => (
                <li key={c.slug}>
                  <StoryCard cluster={c} variant="compact" />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {chips.items.length >= 3 ? (
          <div className={rest.length > 0 ? "lg:col-span-3" : "lg:col-span-7"}>
            <Bars
              id="m3-chips-h"
              title="Chip and AI shares today"
              set={chips}
              href="/markets/screener"
              hrefLabel="Screener"
              footnote="Share price moves from stored quotes."
              when={when}
              compact
            />
          </div>
        ) : null}
      </div>
    </section>
  );
}

const DAY = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Qatar",
});

export function VideoSlot({ video, index }: { video: VideoItem; index: number }) {
  return (
    <section
      aria-labelledby={`m3-video-${index}`}
      className="border-hairline mb-10 border-t pt-8"
    >
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 id={`m3-video-${index}`} className="t-h3 font-editorial text-ink">
          Watch
        </h2>
        <Link href="/videos" className="text-brand text-[12px]">
          All videos <span aria-hidden>→</span>
        </Link>
      </div>
      <div className="max-w-[720px]">
        <VideoCard
          videoId={video.videoId}
          title={video.title}
          channelName={video.channelName}
          thumbnailUrl={video.thumbnailUrl}
          publishedLabel={DAY.format(new Date(video.publishedAt))}
        />
      </div>
      <p className="text-ink-3 mt-2 text-[11px]">
        From {video.channelName}&rsquo;s official YouTube channel. Mizaan does not host
        or edit this video; the player loads from YouTube only when you press play.
      </p>
    </section>
  );
}
