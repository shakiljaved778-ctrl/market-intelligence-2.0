import type { Metadata } from "next";
import { RankingExplainer } from "@/components/news/RankingExplainer";
import { COVER_SIZES } from "@/lib/news/images";
import { storyAgeLabel } from "@/lib/curation/freshness";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { dbSupersedingSlug } from "@/lib/db/queries/wire";
import { explainRanking, readCluster, readWire } from "@/lib/news/read";
import { getQuote, type Priced } from "@/lib/market/service";
import { instrumentBySymbol } from "@/content/instruments";
import { ChangePill } from "@/components/market/ChangePill";
import { PriceStamp } from "@/components/market/Provenance";
import { getDisplayCurrency } from "@/lib/currency/server";
import { sectionMeta } from "@/lib/curation/section";
import { relativeTime } from "@/lib/format/relative-time";
import { formatMoney } from "@/lib/format/currency";
import type { Quote } from "@/lib/providers/types";
import { ArticleBody } from "@/components/news/ArticleBody";
import { AskMizaan } from "@/components/ask/AskMizaan";
import { AdSlot } from "@/components/monetise/AdSlot";
import { validatedMd } from "@/lib/news/ai-validator";
import { relatedStories } from "@/lib/news/related";
import { materiality } from "@/lib/news/materiality";
import { storyTier, supportedOnly, tier2Body, type Tier } from "@/lib/news/tiers";
import { KeyTakeaways } from "@/components/news/KeyTakeaways";
import { flag } from "@/lib/flags";
import { AnalysisPanel } from "@/components/news/AnalysisPanel";
import { storyPanel } from "@/lib/analysis/story-panel-read";
import { VideoGrid } from "@/components/video/VideoGrid";
import { loadVideoChannels } from "@/lib/videos/channels";
import { videosForStory } from "@/lib/videos/hub";
import { readVideos } from "@/lib/videos/read";
import { extractEntities } from "@/lib/entities/extract";
import { isDeveloping } from "@/lib/news/live-page";
import { liveEditorialIds } from "@/content/editorial";
import { connectTheDots, storyImpact } from "@/lib/news/impact";
import { REGION_RAILS, SECTOR_RAILS } from "@/content/home-rails";
import { geoTags } from "@/lib/news/mix";
import { wordCount } from "@/lib/providers/groq";
import { mentionedMarkets } from "@/lib/market/reaction";
import { itemsByKey } from "@/lib/market/markets-now-read";
import { MarketReaction, readReactionRows } from "@/components/market/MarketReaction";
import { CoverArt } from "@/components/news/CoverArt";
import { StoryGallery } from "@/components/news/StoryGallery";
import { isGccRegion, regionLabel } from "@/lib/curation/region";
import { ReadingProgress } from "@/components/news/ReadingProgress";
import { storyKeyNumber } from "@/lib/og/story-key";
import { HowMade } from "@/components/news/HowMade";
import { dbCorrectionsForStory } from "@/lib/db/queries/corrections";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { SaveButton } from "@/components/my/SaveButton";
import { NewsletterSignup } from "@/components/news/NewsletterSignup";
import { ShareButtons } from "@/components/ui/ShareButtons";
import { SignalScore } from "@/components/ui/SignalScore";
import {
  breadcrumbLd,
  canonical,
  graph,
  newsArticleLd,
  languageAlternates,
  ogImage,
  personLd,
} from "@/lib/seo";
import { EDITOR } from "@/lib/author";
import { formatAst, formatAstDate } from "@/lib/format/datetime";

interface Params {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const detail = await readCluster(slug);
  if (!detail) return { title: "Story" };
  const { cluster } = detail;
  const description = (cluster.dek ?? cluster.title).slice(0, 150);
  const section = sectionMeta(cluster.section).label;
  // v3 Phase 7A (seoV3): the share card adds a stored market move + mini chart.
  const image = ogImage(
    cluster.title,
    section,
    await storyKeyNumber(cluster),
    // Mizaan 2.0 (§7.4): the share card carries the section colour.
    flag("m2Ws4") ? sectionMeta(cluster.section).hue : undefined,
  );
  const url = canonical(`/news/${slug}`);
  return {
    title: cluster.title,
    description,
    alternates: { canonical: url, ...languageAlternates(`/news/${slug}`) },
    openGraph: {
      type: "article",
      title: cluster.title,
      description,
      url,
      images: [{ url: image, width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image", title: cluster.title, images: [image] },
  };
}

export default async function ClusterPage({ params }: Params) {
  const { slug } = await params;
  const detail = await readCluster(slug);
  if (!detail) {
    // A story a later clustering run split or merged keeps its URL: it points
    // to the story that now holds its main article.
    const next = await dbSupersedingSlug(slug).catch(() => null);
    if (next) permanentRedirect(`/news/${next}`);
    notFound();
  }
  const { cluster, members, body: storedBody, gallery } = detail;
  // Mizaan 2.0 (#12, #13): the AI text is shown through the post-generation
  // validator — weekdays from data, no unattributed voices. Stored text is
  // unchanged.
  let body =
    storedBody && flag("m2Ws1")
      ? {
          ...storedBody,
          md: validatedMd(cluster.slug, {
            md: storedBody.md,
            sourceTexts: members.flatMap((m) => [m.headline, m.dek ?? ""]),
            eventTime: cluster.eventTime,
          }),
        }
      : storedBody;
  const storyEntities = flag("contentV3")
    ? extractEntities({
        headline: cluster.sourceTitle ?? cluster.title,
        dek: cluster.dek,
        entities: cluster.entities,
        tickers: cluster.tickers,
      }).slice(0, 8)
    : [];
  // v3 Phase 4 (analysisV3): the computed analysis panel.
  const storyCorrections = flag("distV3")
    ? await dbCorrectionsForStory(cluster.slug)
    : [];
  const panel = flag("analysisV3") ? await storyPanel(cluster, members, body) : null;
  // v3 Phase 5 (videoV3): official videos from an institution the story names.
  const storyVideos = flag("videoV3")
    ? videosForStory(
        extractEntities({
          headline: cluster.sourceTitle ?? cluster.title,
          dek: cluster.dek,
          entities: cluster.entities,
          tickers: cluster.tickers,
        }).map((e) => e.slug),
        cluster.eventTime,
        loadVideoChannels(),
        await readVideos(48).catch(() => []),
      )
    : [];
  const developing =
    flag("contentV3") && isDeveloping(cluster, members, Date.now(), liveEditorialIds());
  const ranking = await explainRanking(cluster);

  // Right-rail context (real data only): the instruments this story concerns with
  // their latest cached move, and more stories in the same section.
  const [currency, sectionWire] = await Promise.all([
    getDisplayCurrency(),
    readWire({ section: cluster.section }),
  ]);
  type PricedQuote = Priced<Quote> & { value: Quote };
  const instruments: { symbol: string; priced: PricedQuote }[] = (
    await Promise.all(
      cluster.tickers.map(async (symbol) => {
        const priced = await getQuote(symbol);
        return priced.value ? { symbol, priced: priced as PricedQuote } : null;
      }),
    )
  ).filter((x): x is { symbol: string; priced: PricedQuote } => x !== null);
  // Mizaan 2.0 (#23): related = same entity > same ticker > same sector, then
  // recency, from the whole wire; otherwise the section's latest stories.
  // Mizaan 2.0 Workstream 2 (5.7, 5.9): claim support and story tiers. A
  // Tier 3 wire line shows no AI text; a Tier 2 brief keeps the lead and the
  // sourced details only. The stored article is unchanged.
  let tier: Tier | null = null;
  if (flag("m2Ws2") && body) {
    const moves = new Map(instruments.map((i) => [i.symbol, i.priced.value.changePct]));
    tier = storyTier(
      cluster.sourceCount,
      materiality(cluster, { now: Date.now(), moves }).score,
    );
    if (tier === 3) body = null;
    else {
      const data = instruments.flatMap((i) => {
        const q = i.priced.value;
        const pct = Math.abs(q.changePct);
        return [q.priceUsd.toFixed(2), pct.toFixed(1), pct.toFixed(2)];
      });
      const support = [
        ...members.flatMap((m) => [m.headline, m.dek ?? ""]),
        data.join(" "),
      ];
      const checked = supportedOnly(body.md, support);
      if (checked.removed.length > 0)
        console.warn(
          `[claims] ${cluster.slug}: removed ${checked.removed.length} unsupported sentence(s)`,
        );
      body = { ...body, md: tier === 2 ? tier2Body(checked.md) : checked.md };
    }
  }
  const more = flag("m2Ws1")
    ? relatedStories(cluster, await readWire())
    : sectionWire.filter((c) => c.slug !== cluster.slug).slice(0, 4);

  // Published / updated (global repositioning §5.3): when later reports
  // joined the story, show its first publication time and how long ago it was
  // last updated. The story's time is its newest report (lib/curation/cluster.ts).
  const firstMs = Math.min(
    ...members.map((m) => Date.parse(m.publishedAt)).filter(Number.isFinite),
  );
  const firstPublished =
    flag("globalV2") &&
    Number.isFinite(firstMs) &&
    Date.parse(cluster.eventTime) - firstMs >= 5 * 60_000
      ? new Date(firstMs).toISOString()
      : null;

  // Impact and "Connect the dots" (global repositioning §6.4): deterministic,
  // from the ranking inputs and shared instruments, entities and topics.
  const v2 = flag("globalV2");
  const bigMove = instruments.reduce<number | null>(
    (best, i) =>
      best === null || Math.abs(i.priced.value.changePct) > Math.abs(best)
        ? i.priced.value.changePct
        : best,
    null,
  );
  const impact =
    v2 && ranking ? storyImpact(ranking, cluster.sourceCount, bigMove) : null;
  // Evergreen explainers (Eureka) are not news: no dots to current stories.
  const dots =
    v2 && cluster.section !== "eureka" ? connectTheDots(cluster, await readWire()) : [];

  // Region and sector tags and reading time (global repositioning §7.3):
  // presentation of the deterministic geo tags and sector groupings.
  const geo = v2 ? geoTags(cluster) : null;
  const regionTags = geo
    ? [geo.primary, ...geo.secondary].flatMap((b) =>
        REGION_RAILS.filter((r) => r.bucket === b),
      )
    : [];
  const sectorTags = v2 ? SECTOR_RAILS.filter((r) => r.match(cluster)) : [];
  const words = wordCount([cluster.title, cluster.dek ?? "", body?.md ?? ""].join(" "));
  const readingMin = Math.max(1, Math.round(words / 220));

  // Market reaction (global repositioning §4.4): the benchmarks the story names
  // (indices, oil, gold, yields, FX, crypto), from stored values only. Rows
  // with no current value are left out rather than shown as a dash here.
  const reactionItems = flag("globalV2")
    ? itemsByKey(mentionedMarkets(cluster.section, cluster.title, cluster.dek))
    : [];
  const reactions = await readReactionRows(
    reactionItems.map((i) => i.key),
    currency,
  );

  // NewsArticle + BreadcrumbList structured data (§6 SEO) — from our own fields.
  // One trail for the JSON-LD and (v3 Phase 6 B1, layoutV3) the visible crumbs.
  const crumbs = [
    { name: "Home", path: "/" },
    { name: "Wire", path: "/news" },
    {
      name: sectionMeta(cluster.section).label,
      path: `/news/section/${cluster.section}`,
    },
    { name: cluster.title, path: `/news/${cluster.slug}` },
  ];
  const jsonLd = graph(
    personLd(EDITOR),
    newsArticleLd({
      headline: cluster.title,
      description: cluster.dek,
      slug: cluster.slug,
      datePublished: cluster.eventTime,
      dateModified: cluster.eventTime,
      section: sectionMeta(cluster.section).label,
      sources: members.map((m) => m.url),
      imageUrl: cluster.imageUrl,
    }),
    breadcrumbLd(crumbs),
  );

  return (
    <div className="py-8">
      <ReadingProgress />
      {flag("layoutV3") ? <Breadcrumbs items={crumbs} /> : null}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* Cover hero. */}
      <figure className="mb-6">
        <div
          className={`border-line bg-surface w-full overflow-hidden rounded-[14px] border ${flag("m2Ws4") ? "aspect-[16/9] lg:max-w-[880px]" : "aspect-[16/6]"}`}
        >
          <CoverArt
            section={cluster.section}
            seed={cluster.slug}
            imageUrl={cluster.imageUrl}
            feature={{
              place: isGccRegion(cluster.region) ? regionLabel(cluster.region) : null,
            }}
            priority
            sizes={COVER_SIZES.hero}
            alt={
              flag("m2Ws4")
                ? cluster.imageAlt
                : flag("m2Ws1")
                  ? `Illustrative photo for: ${cluster.title}${cluster.imageCredit ? ` (${cluster.imageCredit})` : ""}`
                  : undefined
            }
            className="h-full w-full"
          />
        </div>
        {flag("m2Ws4") && cluster.imageKind === "chart" ? (
          <figcaption className="text-text-low mt-1.5 text-[11px]">
            Chart: Mizaan, from stored daily closes. The dot marks this story&rsquo;s
            date.
          </figcaption>
        ) : cluster.imageCredit ? (
          <figcaption className="text-text-low mt-1.5 text-[11px]">
            Photo:{" "}
            <a
              href={cluster.imageCredit.creditUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-text-mid"
            >
              {cluster.imageCredit.credit}
            </a>{" "}
            / Pexels
          </figcaption>
        ) : null}
      </figure>

      {/* Kicker. */}
      <Link
        href={`/news?section=${cluster.section}`}
        className="t-micro text-ink-3 hover:text-brand"
      >
        {sectionMeta(cluster.section).label}
      </Link>

      {/* Bold sans story headlines (owner decision, 2026-11-27). */}
      <h1 className="story-title text-ink mt-1 max-w-[24ch] font-sans text-3xl leading-tight font-extrabold tracking-tight sm:text-4xl">
        {cluster.title}
      </h1>

      {cluster.dek ? (
        <p className="text-ink-2 mt-3 max-w-[68ch] text-[18px] leading-relaxed">
          {cluster.dek}
        </p>
      ) : null}

      <div className="border-hairline mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-y py-3 text-[12px]">
        <SignalScore score={cluster.importanceScore} asLink />
        <span className="text-signal-strong tnum">
          {cluster.sourceCount} {cluster.sourceCount === 1 ? "source" : "sources"}
        </span>
        <span className="text-ink-3">
          {storyAgeLabel(cluster.section, cluster.eventTime)}
        </span>
        <div
          className={
            flag("layoutV3") ? "ml-auto flex flex-wrap items-center gap-2" : "ml-auto"
          }
        >
          {flag("layoutV3") ? (
            <SaveButton slug={cluster.slug} title={cluster.title} />
          ) : null}
          <ShareButtons
            title={cluster.title}
            url={canonical(`/news/${cluster.slug}`)}
          />
        </div>
      </div>

      {/* v3 Phase 7B (distV3): corrections issued for this story, newest first. */}
      {storyCorrections.length > 0 ? (
        <aside
          aria-label="Corrections"
          className="border-hairline bg-surface-2 mt-4 rounded-[8px] border px-4 py-3 text-[13px]"
        >
          {storyCorrections.map((c) => (
            <p key={c.id} className="text-ink-2">
              <strong className="text-ink">
                Correction, {formatAstDate(c.issuedAt)}:
              </strong>{" "}
              {c.note}
            </p>
          ))}
          <p className="text-ink-3 mt-1 text-[11px]">
            <Link href="/corrections" className="hover:underline">
              All corrections
            </Link>
          </p>
        </aside>
      ) : null}

      {v2 ? (
        <ul className="mt-2 flex flex-wrap items-center gap-2 text-[12px]">
          {regionTags.map((r) => (
            <li key={r.id}>
              <Link
                href={`/region/${r.id}`}
                className="border-hairline text-ink-2 hover:text-brand rounded-full border px-2 py-0.5"
              >
                {r.label}
              </Link>
            </li>
          ))}
          {sectorTags.map((r) => (
            <li key={r.id}>
              <Link
                href={r.href}
                className="border-hairline text-ink-2 hover:text-brand rounded-full border px-2 py-0.5"
              >
                {r.label}
              </Link>
            </li>
          ))}
          <li className="text-ink-3">{readingMin} min read</li>
        </ul>
      ) : null}

      {ranking ? (
        <RankingExplainer breakdown={ranking} sourceCount={cluster.sourceCount} />
      ) : null}

      {impact ? (
        <p className="text-ink-2 mt-2 text-[12px]">
          <span className="border-hairline bg-surface text-ink mr-2 inline-block rounded-[4px] border px-1.5 py-0.5 text-[11px] font-medium">
            Impact: {impact.level}
          </span>
          {impact.reason}.{" "}
          <span className="text-ink-4">Computed from coverage and market data.</span>
        </p>
      ) : null}

      {/* Editorial byline + visible published date in AST (§4 E-E-A-T). */}
      <p className="text-ink-3 mt-2 text-[12px]">
        Edited by{" "}
        <Link
          href={`/author/${EDITOR.slug}`}
          className="hover:text-brand underline-offset-2 hover:underline"
        >
          {EDITOR.name}
        </Link>{" "}
        · AI-assisted summary from {cluster.sourceCount} cited{" "}
        {cluster.sourceCount === 1 ? "source" : "sources"} ·{" "}
        {firstPublished ? (
          <>
            Published{" "}
            <time dateTime={firstPublished}>{formatAst(firstPublished)} AST</time> ·
            Updated{" "}
            <time
              dateTime={cluster.eventTime}
              title={`${formatAst(cluster.eventTime)} AST`}
            >
              {relativeTime(cluster.eventTime)}
            </time>
          </>
        ) : (
          <time dateTime={cluster.eventTime}>{formatAst(cluster.eventTime)} AST</time>
        )}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {cluster.tickers.map((t) => (
          <Link
            key={t}
            href={`/quote/${t}`}
            className="tnum border-hairline text-ink-2 hover:text-brand rounded-[4px] border px-1.5 py-0.5 text-[12px]"
          >
            {t}
          </Link>
        ))}
        {cluster.topics.map((t) => (
          <Link key={t} href={`/news?topic=${t}`} className="text-ink-3 text-[12px]">
            #{t.replace(/_/g, " ")}
          </Link>
        ))}
      </div>
      {/* v3 Phase 3 (part B): entity pages and live coverage. */}
      {flag("contentV3") ? (
        <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px]">
          {developing ? (
            <Link
              href={`/live/${cluster.slug}`}
              className="text-brand inline-flex items-center gap-1.5 font-medium"
            >
              <span className="live-dot inline-block" aria-hidden />
              Follow live
            </Link>
          ) : null}
          {storyEntities.length > 0 ? (
            <span className="text-ink-3">More on</span>
          ) : null}
          {storyEntities.map((e) => (
            <Link
              key={e.slug}
              href={`/entity/${e.slug}`}
              className="border-hairline text-ink-2 hover:text-brand rounded-full border px-2 py-0.5"
            >
              {e.name}
            </Link>
          ))}
        </div>
      ) : null}

      <MarketReaction
        rows={reactions}
        headline={cluster.sourceTitle ?? cluster.title}
      />

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <section className="lg:col-span-8">
          {/* AI-written original brief — our content, synthesised from the facts. */}
          {body ? (
            <article className="bg-surface-2 border-hairline mb-8 rounded-[8px] border p-5">
              <div className="text-signal-strong mb-3 inline-flex items-center gap-2 text-[11px] font-medium">
                <span aria-hidden>◆</span>
                AI-written · from {cluster.sourceCount}{" "}
                {cluster.sourceCount === 1 ? "cited source" : "cited sources"}
              </div>
              <KeyTakeaways md={body.md} />
              <ArticleBody md={body.md} />
              <p className="text-ink-3 mt-5 text-[11px] leading-relaxed">
                Written by AI from the cited reports below — original text, not copied
                from any source. Informational only, not investment advice; verify
                against the originals.
              </p>
              {flag("seoV3") ? (
                <HowMade
                  model={body.model}
                  sources={members.length}
                  eventTime={cluster.eventTime}
                />
              ) : null}
            </article>
          ) : null}

          {panel ? <AnalysisPanel {...panel} /> : null}
          {/* Mizaan 2.0 (§10.5): article ad slot (placeholders in staging only). */}
          <AdSlot id="article-mid" />
          {/* Mizaan 2.0 (§8.4): Ask Mizaan, UI only — cited Mizaan stories, no model. */}
          {flag("m2Ask") ? (
            <div className="mb-8">
              <AskMizaan slug={cluster.slug} ticker={cluster.tickers[0]} />
            </div>
          ) : null}
          {storyVideos.length > 0 ? (
            <section aria-labelledby="story-watch" className="mb-8">
              <h2 id="story-watch" className="t-micro text-ink-3 mb-3">
                Watch · official video
              </h2>
              <VideoGrid videos={storyVideos} />
            </section>
          ) : null}

          <StoryGallery photos={gallery} />

          <h2 id="sources" className="t-micro text-ink-3 mb-3 scroll-mt-24">
            Sources · {members.length} {members.length === 1 ? "report" : "reports"}
          </h2>
          <ol className="border-hairline border-t">
            {members.map((m, i) => (
              <li
                key={`${m.url}-${i}`}
                className="border-hairline flex gap-3 border-b py-3"
              >
                <span className="tnum text-signal-strong mt-0.5 shrink-0 text-[12px]">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[12px]">
                    <span className="text-ink-2 font-medium">{m.sourceName}</span>
                    <span className="text-ink-3">· {relativeTime(m.publishedAt)}</span>
                  </div>
                  <h3 className="font-editorial text-ink mt-1 max-w-[68ch] text-[17px] leading-snug">
                    {m.headline}
                  </h3>
                  {m.dek ? (
                    <p className="text-ink-2 mt-1 max-w-[68ch] text-[13px]">{m.dek}</p>
                  ) : null}
                  <a
                    href={m.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-ink-3 hover:text-brand mt-1 inline-block text-[12px]"
                  >
                    Read at source <span aria-hidden>↗</span>
                  </a>
                </div>
              </li>
            ))}
          </ol>
          <p className="text-ink-3 mt-3 text-[11px]">
            Headlines and short deks only, each linked to its source. We never republish
            article text.
          </p>
          <p className="text-ink-4 mt-4 text-[11px]">
            <Link
              href={`/corrections?url=${encodeURIComponent(canonical(`/news/${cluster.slug}`))}`}
              className="hover:text-brand underline-offset-2 hover:underline"
            >
              Report an error
            </Link>
          </p>

          {/* Newsletter signup (§6) — article end, inside a card. */}
          <div className="mt-8">
            <NewsletterSignup source={`article:${cluster.slug}`} />
          </div>
        </section>

        <aside className="lg:col-span-4">
          <div className="flex flex-col gap-7 lg:sticky lg:top-4">
            <div className="border-brand border-l-2 pl-4">
              <div className="text-signal-strong flex items-center gap-2 text-[12px]">
                <span aria-hidden>◆</span>
                <span>Why this ranks</span>
              </div>
              <p className="text-ink-3 mt-2 text-[13px] leading-relaxed">
                Ranked {cluster.importanceScore}/100 from {cluster.sourceCount}{" "}
                independent
                {cluster.sourceCount === 1 ? " source" : " sources"}, source tier,
                associated market moves and recency. See{" "}
                <Link href="/methodology" className="text-brand">
                  methodology
                </Link>
                .
              </p>
            </div>

            {instruments.length > 0 ? (
              <div>
                <h2 className="text-text-mid mb-2.5 text-[11px] font-medium tracking-[0.12em] uppercase">
                  Instruments in this story
                </h2>
                <ul className="border-hairline divide-hairline divide-y border-t border-b">
                  {instruments.map(({ symbol, priced }) => (
                    <li key={symbol} className="py-2.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <Link
                          href={`/quote/${symbol}`}
                          className="tnum text-ink hover:text-brand text-[13px] font-medium"
                          title={instrumentBySymbol(symbol)?.name ?? symbol}
                        >
                          {symbol}
                          {instrumentBySymbol(symbol) ? (
                            <span className="text-ink-3 ml-2 font-normal">
                              {instrumentBySymbol(symbol)?.name}
                            </span>
                          ) : null}
                        </Link>
                        <span className="flex items-baseline gap-2">
                          <span className="tnum text-ink-2 text-[13px]">
                            {formatMoney(priced.value.priceUsd, currency)}
                          </span>
                          <ChangePill
                            pct={priced.value.changePct}
                            className="text-[11px]"
                          />
                        </span>
                      </div>
                      <PriceStamp stamp={priced} className="mt-1 block" />
                    </li>
                  ))}
                </ul>
                <p className="text-ink-3 mt-2 text-[11px]">
                  Latest stored price; change versus the prior close.
                </p>
              </div>
            ) : null}

            {dots.length > 0 ? (
              <div>
                <h2 className="t-micro text-ink-3 mb-2.5">Connect the dots</h2>
                <ul className="border-hairline divide-hairline divide-y border-t border-b">
                  {dots.map((d) => (
                    <li key={d.cluster.slug} className="py-2.5">
                      <Link
                        href={`/news/${d.cluster.slug}`}
                        className="text-ink hover:text-brand block text-[14px] leading-snug font-semibold"
                      >
                        {d.cluster.title}
                      </Link>
                      <p className="text-ink-3 mt-1 text-[11px]">
                        Linked by: {d.shared.join(", ")}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {more.length > 0 ? (
              <div>
                <h2 className="t-micro text-ink-3 mb-2.5">
                  {flag("m2Ws1")
                    ? "Related stories"
                    : `More in ${sectionMeta(cluster.section).label}`}
                </h2>
                <ul className="border-hairline divide-hairline divide-y border-t border-b">
                  {more.map((c) => (
                    <li key={c.slug} className="py-2.5">
                      <Link href={`/news/${c.slug}`} className="group block">
                        <div className="flex items-center gap-2 text-[11px]">
                          <span className="text-signal-strong tnum">
                            ◆ {c.importanceScore}
                          </span>
                          <span className="text-ink-3">
                            {c.sourceCount} {c.sourceCount === 1 ? "source" : "sources"}
                          </span>
                        </div>
                        <h3 className="font-editorial text-ink mt-0.5 text-[14px] leading-snug underline-offset-2 group-hover:underline">
                          {c.title}
                        </h3>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
