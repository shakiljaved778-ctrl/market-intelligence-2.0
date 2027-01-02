import Link from "next/link";
import { storyAgeLabel } from "@/lib/curation/freshness";
import type { WireCluster } from "@/lib/news/read";
import { CoverArt } from "./CoverArt";
import { COVER_SIZES } from "@/lib/news/images";
import { isGccRegion, regionLabel, type Region } from "@/lib/curation/region";

/** The Gulf country (or "GCC") a story concerns, for its drawn cover. */
function placeOf(region: Region | undefined): string | null {
  return region && isGccRegion(region) ? regionLabel(region) : null;
}
import { SectionTag } from "./SectionTag";
import { SignalScore } from "@/components/ui/SignalScore";
import { InstrumentChip } from "@/components/ui/InstrumentChip";
import { flag } from "@/lib/flags";
import { showImportance } from "@/lib/news/front-page";
import { importanceSummary } from "@/lib/news/score-text";
import { leadPhotoUrl } from "@/lib/news/topic-photo";

/**
 * v3 L9 (`trustV3`): who made what the card shows. "AI-assisted" only when an
 * AI brief or AI headline is shown; a source's own headline is credited to the
 * wire desk, which selects and ranks it. PURE.
 */
export function cardByline(c: Pick<WireCluster, "aiAssisted" | "sourceCount">): string {
  const n = c.sourceCount;
  const from = n > 1 ? `Built from ${n} sources` : "From 1 source";
  return c.aiAssisted
    ? `Mizaan AI Desk · AI-assisted · ${from}`
    : `Mizaan Wire Desk · ${from}`;
}

function absolute(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "UTC",
    });
  } catch {
    return iso;
  }
}

/**
 * Story card — one editorial unit in three sizes (lead / standard / compact).
 * Anatomy: section kicker, headline, deck, then a meta row with the ◆ signal
 * score (saffron), source count and relative time (absolute on hover), plus
 * bound instrument chips. Hover shifts the surface + underlines the headline;
 * no card lift (§ data-UI discipline).
 */
export function StoryCard({
  cluster,
  variant = "card",
  priority = false,
  headingAs = "h3",
}: {
  cluster: WireCluster;
  variant?: "lead" | "card" | "compact";
  /** The page's largest image (its LCP): its cover loads first. */
  priority?: boolean;
  /** Heading level of the title (cards and lead only); h2 when it is the
   *  first heading under the page's h1, so heading levels never skip. */
  headingAs?: "h2" | "h3";
}) {
  const Heading = headingAs;
  const trust = flag("trustV3");
  // Front page enhancement 4.3 (m3Brand): the headline size table and the
  // sub-headline (same family as the headline, 8–10px below it).
  const m3 = flag("m3Brand");
  const sub = m3 ? (cluster.subheadline?.text ?? null) : null;
  const desks = flag("m3Desks");
  // Mizaan 2.0 (§7.2, §7.3): alt text on every cover; 4:3 cards, 1:1 thumbnails.
  const m2img = flag("m2Ws4");
  const explanation =
    trust && cluster.importance
      ? importanceSummary(cluster.importance, cluster.sourceCount)
      : undefined;
  // Upgrade brief A5 (`frontPageGate`): a card does not show a score below
  // 40 — "20/100" on a lead tells readers the story is not important.
  const showScore = !flag("frontPageGate") || showImportance(cluster.importanceScore);
  const byline = trust ? (
    <p className="text-ink-3 mt-1.5 text-[11px]">{cardByline(cluster)}</p>
  ) : null;
  const time = (
    <span className="text-ink-3" title={absolute(cluster.eventTime)}>
      {storyAgeLabel(cluster.section, cluster.eventTime)}
    </span>
  );
  const sources = (
    <span className="text-signal-strong tnum" title="Distinct source count">
      {cluster.sourceCount} {cluster.sourceCount === 1 ? "source" : "sources"}
    </span>
  );

  if (variant === "compact") {
    return (
      <Link
        href={`/news/${cluster.slug}`}
        className="group hover:bg-surface-2 -mx-2 flex gap-3.5 rounded-[6px] px-2 py-3.5 transition-colors"
      >
        <div
          className={`border-hairline bg-surface h-16 shrink-0 overflow-hidden rounded-[6px] border ${m2img ? "w-16" : "w-24"}`}
        >
          <CoverArt
            section={cluster.section}
            seed={cluster.slug}
            imageUrl={cluster.imageUrl}
            label={false}
            alt={m2img ? cluster.imageAlt : undefined}
            sizes={COVER_SIZES.thumb}
            className="h-full w-full"
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <SectionTag section={cluster.section} region={cluster.region} />
            {showScore ? (
              <SignalScore
                score={cluster.importanceScore}
                showValue={false}
                explanation={explanation}
              />
            ) : null}
          </div>
          <h3
            className={`story-title text-ink mt-1.5 line-clamp-2 font-sans leading-snug font-bold tracking-tight underline-offset-2 group-hover:underline ${m3 ? "text-[17px]" : "text-[15px]"}`}
          >
            {cluster.title}
          </h3>
          {byline}
          {/* Mizaan 2.0 §9.5: a time and source count on every card. */}
          {flag("m2Ws6") ? (
            <p className="mt-1 flex items-center gap-2 text-[11px]">
              {sources}
              <span aria-hidden className="text-ink-4">
                ·
              </span>
              {time}
            </p>
          ) : null}
        </div>
      </Link>
    );
  }

  const isLead = variant === "lead";
  return (
    <Link
      href={`/news/${cluster.slug}`}
      className="card group hover:bg-surface-2 flex flex-col overflow-hidden transition-colors"
    >
      <div
        className={`card-cover border-hairline bg-surface w-full shrink-0 overflow-hidden border-b ${m2img && !isLead ? "aspect-[4/3]" : "aspect-[16/9]"}`}
      >
        <CoverArt
          section={cluster.section}
          seed={cluster.slug}
          imageUrl={
            // Front page enhancement 6.5 (m3Desks): the lead photo ≥ 1600px wide.
            desks && isLead ? leadPhotoUrl(cluster.imageUrl) : cluster.imageUrl
          }
          alt={m2img ? cluster.imageAlt : undefined}
          label={!cluster.imageUrl}
          feature={{ place: placeOf(cluster.region) }}
          priority={priority}
          className="h-full w-full transition duration-500 group-hover:scale-[1.02]"
        />
      </div>
      {desks &&
      cluster.imageUrl &&
      cluster.imageCredit &&
      cluster.imageKind !== "chart" ? (
        // A visible photo credit (the photographer, via Pexels).
        <p className="text-ink-3 px-5 pt-2 text-[10px]">
          Photo: {cluster.imageCredit.credit}
        </p>
      ) : null}
      <div className={`flex flex-1 flex-col ${isLead ? "p-6" : "p-5"}`}>
        <div className="mb-3 flex items-center gap-2 text-[12px]">
          <SectionTag section={cluster.section} region={cluster.region} />
          <span className="ml-auto">{sources}</span>
          <span aria-hidden className="text-ink-4">
            ·
          </span>
          {time}
        </div>
        <Heading
          className={`story-title text-ink font-sans font-bold tracking-tight underline-offset-2 group-hover:underline ${
            m3
              ? isLead
                ? "text-[32px] leading-[1.1] font-extrabold sm:text-[42px]"
                : "line-clamp-3 text-[21px] leading-snug"
              : isLead
                ? "text-2xl leading-tight sm:text-3xl"
                : "line-clamp-3 text-[18px] leading-snug"
          }`}
        >
          {cluster.title}
        </Heading>
        {m3 && sub ? (
          <p
            className={`text-ink-2 mt-2.5 font-sans font-medium ${
              isLead
                ? "text-[18px] leading-snug sm:text-[20px]"
                : "line-clamp-2 text-[15px] leading-snug sm:text-[16px]"
            }`}
          >
            {sub}
          </p>
        ) : null}
        {byline}
        {!m3 && cluster.dek ? (
          <p
            className={`text-ink-2 mt-2 text-[14px] leading-relaxed ${
              isLead ? "" : "line-clamp-2"
            }`}
          >
            {cluster.dek}
          </p>
        ) : null}
        <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
          {showScore ? (
            <SignalScore score={cluster.importanceScore} explanation={explanation} />
          ) : null}
          {cluster.tickers.slice(0, isLead ? 5 : 3).map((t) => (
            <InstrumentChip key={t} symbol={t} asLink={false} />
          ))}
        </div>
      </div>
    </Link>
  );
}
