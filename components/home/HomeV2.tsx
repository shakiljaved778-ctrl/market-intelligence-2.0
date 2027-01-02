import { HomeWatch } from "@/components/video/HomeWatch";
import Link from "next/link";
import { SITE } from "@/content/site.config";
import { BreakingBanner } from "@/components/news/BreakingBanner";
import { EdgeBand } from "@/components/news/EdgeBand";
import { LiveTicker } from "@/components/news/LiveTicker";
import { NewsletterSignup } from "@/components/news/NewsletterSignup";
import { OriginalCard } from "@/components/news/OriginalCard";
import { StoryCard } from "@/components/news/StoryCard";
import { WallStreetList, WallStreetMovers } from "@/components/home/WallStreet";
import { storyAgeLabel } from "@/lib/curation/freshness";
import { MarketsNow } from "@/components/market/MarketsNow";
import { liveEditorialIds } from "@/content/editorial";
import { instrumentBySymbol } from "@/content/instruments";
import type { DisplayCurrency } from "@/lib/currency/peg";
import {
  EARNINGS_AHEAD_DAYS,
  IPO_AHEAD_DAYS,
  readCalendars,
} from "@/lib/market/calendar";
import { readUniverse } from "@/lib/market/read";
import { formatAsOf } from "@/lib/market/provenance";
import { readBreaking } from "@/lib/news/breaking-read";
import { pickFeatured } from "@/lib/news/featured";
import { frontPageVerdict } from "@/lib/news/front-page";
import { buildHomeV2 } from "@/lib/news/home-v2";
import { ReleaseList } from "@/components/data/ReleaseList";
import { readReleases } from "@/lib/providers/release-calendar";
import { mixFor } from "@/lib/news/region-pref";
import { getRegionPref } from "@/lib/news/region-pref-server";
import { RegionSwitcher } from "@/components/home/RegionSwitcher";
import { LIVE_MIN_LOOP, liveTicker } from "@/lib/news/live";
import { flag } from "@/lib/flags";
import { loadSources } from "@/lib/curation/config";
import { EdgeBriefings } from "@/components/home/EdgeBriefings";
import { WatchlistRail } from "@/components/my/WatchlistRail";
import { BUCKET_LABELS, MIX_CONFIG } from "@/lib/news/mix";
import { readLatestOriginal } from "@/lib/news/originals";
import type { WireCluster } from "@/lib/news/read";
import { MarketBoard, MarketWrapCard } from "@/components/market/MarketBoard";
import { readMarketBoard } from "@/lib/market/market-board-read";
import { summarise, type BarSet } from "@/lib/market/market-board";
import {
  CHIP_SHARES,
  editorsPicks,
  isRoutine,
  liveWireAllowed,
  namedMoverStories,
  techDesk,
} from "@/lib/news/desks";
import { editorsPins } from "@/lib/news/editors-picks";
import { materiality } from "@/lib/news/materiality";
import { videoSlots } from "@/lib/videos/slots";
import { readVideos, type VideoItem } from "@/lib/videos/read";
import { EditorsPicksBlock, TechDesk, VideoSlot } from "@/components/home/DeskBlocks";
import { rowItemOfStamp, rowStamp } from "@/lib/market/row-stamp";
import { FundsDeskBlock } from "@/components/market/FundsDesk";
import { ShariaBlock } from "@/components/home/ShariaBlock";
import { readSharia } from "@/lib/market/sharia-read";
import { islamicFinanceStories } from "@/lib/news/sharia";
import { readDerivatives, readFundsDesk } from "@/lib/market/funds-read";
import {
  KIND_LABELS,
  storiesForMovers,
  WALL_STREET_CONFIG,
  wallStreetMovers,
} from "@/lib/news/wall-street";

const DOHA_DAY = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Qatar",
  weekday: "long",
  day: "numeric",
  month: "long",
});
// Mizaan 2.0 (#8): the hero date carries the year.
const DOHA_DAY_YEAR = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Qatar",
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

const dateLabel = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

function SectionHead({
  id,
  title,
  href,
  link,
}: {
  id: string;
  title: string;
  href?: string;
  link?: string;
}) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <h2 id={id} className="t-h3 font-editorial text-ink">
        {title}
      </h2>
      {href ? (
        <Link href={href} className="text-brand text-[12px] whitespace-nowrap">
          {link ?? "More"} <span aria-hidden>→</span>
        </Link>
      ) : null}
    </div>
  );
}

/** A column of headlines under a linked heading (text only: rails sit five abreast). */
function RailColumn({
  title,
  href,
  stories,
  fill = [],
}: {
  title: string;
  href: string;
  stories: WireCluster[];
  /** Mizaan 2.0 (#19): nearby-region stories, shown under their own label. */
  fill?: WireCluster[];
}) {
  return (
    <div className="min-w-0">
      <Link
        href={href}
        className="text-ink hover:text-brand mb-2 inline-flex items-center gap-1 text-[14px] font-semibold"
      >
        {title} <span aria-hidden>→</span>
      </Link>
      <ul className="border-hairline divide-hairline divide-y border-t">
        {stories.map((c) => (
          <li key={c.slug} className="py-2.5">
            <Link
              href={`/news/${c.slug}`}
              className="text-ink hover:text-brand line-clamp-3 text-[14px] leading-snug font-semibold"
            >
              {c.title}
            </Link>
            <p className="text-ink-3 mt-1 text-[11px]">
              <span className="text-signal-strong tnum">
                {c.sourceCount} {c.sourceCount === 1 ? "source" : "sources"}
              </span>{" "}
              · {storyAgeLabel(c.section, c.eventTime)}
            </p>
          </li>
        ))}
      </ul>
      {fill.length > 0 ? (
        <>
          <p className="t-micro text-ink-3 mt-3 mb-1">Also from the region</p>
          <ul className="border-hairline divide-hairline divide-y border-t">
            {fill.map((c) => (
              <li key={c.slug} className="py-2.5">
                <Link
                  href={`/news/${c.slug}`}
                  className="text-ink-2 hover:text-brand line-clamp-3 text-[13px] leading-snug"
                >
                  {c.title}
                </Link>
                {/* Mizaan 2.0 §9.5: a time and source count on every card. */}
                {flag("m2Ws6") ? (
                  <p className="text-ink-3 mt-1 text-[11px]">
                    <span className="text-signal-strong tnum">
                      {c.sourceCount} {c.sourceCount === 1 ? "source" : "sources"}
                    </span>{" "}
                    · {storyAgeLabel(c.section, c.eventTime)}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}

/**
 * Homepage v2 (global repositioning Phase 5, brief §7.1). Slot selection is
 * the pure builder in lib/news/home-v2.ts; this renders it in the brief's
 * order. The market tape (1) sits in the layout on every page.
 */
/** Source id → tier, for the financial lead rule (read once per process). */
let tiers: Record<string, string> | null = null;
function sourceTiers(): Record<string, string> {
  if (!tiers)
    tiers = Object.fromEntries(loadSources().map((s) => [s.id, s.tier ?? "outlet"]));
  return tiers;
}

export async function HomeV2({
  clusters,
  currency,
  frontPage,
}: {
  clusters: WireCluster[];
  currency: DisplayCurrency;
  /**
   * Front page v2 (frontPageV2, FRONTPAGE_V2.md): the Lead Stack, its
   * Breaking bar and "5 Things". When given, they replace the lead, Wall
   * Street lead and Top stories blocks; every other block stays.
   */
  frontPage?: {
    breaking: React.ReactNode;
    lead: React.ReactNode;
    five: React.ReactNode;
  };
}) {
  const now = new Date();
  const t = now.getTime();
  const pick = pickFeatured(clusters);
  const [breaking, original, calendar, universe, releases] = await Promise.all([
    readBreaking(clusters, t),
    readLatestOriginal(t),
    readCalendars(t).catch(() => null),
    readUniverse().catch(() => []),
    // Mizaan 2.0 (§8.5): official release dates, stored by the EOD job.
    flag("m2Ws5") ? readReleases().catch(() => null) : Promise.resolve(undefined),
  ]);
  // Current moves only: an older quote's change is not today's move.
  const quotes = universe.map((r) => ({ ...r, asOf: r.quote.asOf }));
  const since = t - WALL_STREET_CONFIG.moverMaxAgeHours * 3_600_000;
  const moves = new Map(
    quotes
      .filter((q) => Date.parse(q.asOf) >= since)
      .map((q) => [q.symbol, q.changePct]),
  );
  // v3 Phase 6 B2 (homeV3): the reader's region re-weights the mix and puts
  // its rail first; "global" (also the flag-off value) is the standard mix.
  const region = await getRegionPref();
  const built = buildHomeV2(clusters, {
    now: t,
    featured: pick,
    movers: moves,
    config: mixFor(region),
    regionPref: region,
    sourceKinds: sourceTiers(),
  });
  // Front page enhancement, Phase 3 (m3Desks): Editor's Picks and the Tech &
  // AI desk take the most important stories not already in Top stories or
  // Wall Street; a story appears once on the page, so the rails below drop
  // them; routine notices leave Trending and Wall Street.
  let home = built;
  let picks: ReturnType<typeof editorsPicks> = [];
  let tech: WireCluster[] = [];
  if (flag("m3Desks")) {
    const wallStreet = built.wallStreet.filter((p) => !isRoutine(p.cluster));
    const used = new Set<string>([
      ...(built.lead ? [built.lead.slug] : []),
      ...built.top.map((c) => c.slug),
      ...wallStreet.map((p) => p.cluster.slug),
    ]);
    picks = editorsPicks(clusters, {
      now: t,
      used,
      score: (c) => materiality(c, { now: t, moves }).score,
      pins: editorsPins(),
      ...(flag("frontPageGate")
        ? {
            gate: (c: WireCluster) => frontPageVerdict(c, sourceTiers()).eligible,
          }
        : {}),
    });
    for (const p of picks) used.add(p.cluster.slug);
    tech = techDesk(clusters, { now: t, used });
    const taken = new Set([
      ...picks.map((p) => p.cluster.slug),
      ...tech.map((c) => c.slug),
    ]);
    const keep = (c: WireCluster) => !taken.has(c.slug);
    const rail = <R,>(r: {
      rail: R;
      stories: WireCluster[];
      fill?: WireCluster[];
    }) => ({
      ...r,
      stories: r.stories.filter(keep),
      fill: r.fill?.filter(keep),
    });
    home = {
      ...built,
      wallStreet,
      trending: built.trending.filter((c) => keep(c) && !isRoutine(c)),
      regions: built.regions.map(rail).filter((r) => r.stories.length > 0),
      sectors: built.sectors.map(rail).filter((r) => r.stories.length > 0),
      deals: built.deals.map(rail).filter((r) => r.stories.length > 0),
      sports: built.sports.filter(keep),
    };
  }
  const moverRows = wallStreetMovers(quotes, t);
  const allMoverStories = storiesForMovers(
    moverRows.map((r) => r.symbol),
    clusters,
    t,
  );
  // Front page enhancement 6.4 (m3Desks): a mover links to a story only when
  // the story's headline or summary names that company.
  const desks = flag("m3Desks");
  const moverStories = desks ? namedMoverStories(allMoverStories) : allMoverStories;
  // The Mizaan Original leads (owner decision, 2026-12-01); without a current
  // one, the most important Wall Street story takes the lead card.
  const wsLead = original ? null : (home.wallStreet[0]?.cluster ?? null);
  const wsList = wsLead ? home.wallStreet.slice(1) : home.wallStreet;
  const trust = flag("trustV3");
  const m2order = flag("m2Ws6");
  // v3 L3: with trustV3 the ticker skips the Wall Street stories shown just
  // below it, so a story appears once above the fold.
  const aboveFold = new Set(home.wallStreet.map((p) => p.cluster.slug));
  const live = liveTicker(
    // Front page enhancement 6.1 (m3Desks): finance, economy, deals, energy,
    // crypto and technology only.
    desks ? clusters.filter(liveWireAllowed) : clusters,
    liveEditorialIds(t),
    t,
    MIX_CONFIG,
    // Front page enhancement 6.1 (m3Desks): a story appears once on the page,
    // so the Live wire skips the stories the blocks below show.
    flag("m3Desks")
      ? {
          exclude: new Set([
            ...aboveFold,
            ...(home.lead ? [home.lead.slug] : []),
            ...home.top.map((c) => c.slug),
            ...picks.map((p) => p.cluster.slug),
            ...tech.map((c) => c.slug),
          ]),
        }
      : trust
        ? { exclude: aboveFold }
        : {},
  );
  const label = (c: WireCluster) => BUCKET_LABELS[home.bucketOf.get(c) ?? "global"];
  const earnings = (calendar?.earnings ?? []).slice(0, 6);
  const ipos = (calendar?.ipos ?? [])
    .filter((i) => i.date >= now.toISOString().slice(0, 10))
    .slice(0, 4);

  const headerBlock = (
    <>
      {/* One h1 per page (screen readers, search engines); the homepage's
          visible headings start at h2. Wording is the site title's. */}
      <h1 className="sr-only">{SITE.title}</h1>
      <div className="mb-5 flex items-baseline justify-between">
        <p className="t-micro text-ink-3 inline-flex items-center gap-2">
          <span className="live-dot inline-block align-middle" aria-hidden />
          <span data-volatile>
            {(flag("m2Ws1") ? DOHA_DAY_YEAR : DOHA_DAY).format(now)}
          </span>
        </p>
        <Link href="/news" className="text-brand text-[12px] whitespace-nowrap">
          The wire <span aria-hidden>→</span>
        </Link>
      </div>
    </>
  );
  const breakingBlock = (
    <>
      {/* 2. Breaking / Developing */}
      {breaking ? <BreakingBanner item={breaking} /> : null}
      <LiveTicker
        items={live}
        now={now}
        // Mizaan 2.0 (#1): one list, scrolled sideways — no duplicated track.
        loop={!flag("m2Ws1") && (!trust || live.length >= LIVE_MIN_LOOP)}
      />
    </>
  );
  const wallStreetBlock = (
    <>
      {/* Lead: the Mizaan Original, then Wall Street (outside the content mix) */}
      <section aria-labelledby="wall-street-heading" className="mb-10">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {original || wsLead ? (
            <div className="lg:col-span-7">
              {original ? (
                <OriginalCard original={original} priority headingAs="h2" />
              ) : wsLead ? (
                <>
                  <p className="t-micro text-ink-3 mb-2">
                    {home.wallStreet[0] ? KIND_LABELS[home.wallStreet[0].kind] : ""}
                  </p>
                  <StoryCard cluster={wsLead} variant="lead" priority headingAs="h2" />
                </>
              ) : null}
            </div>
          ) : null}
          <div className={original || wsLead ? "lg:col-span-5" : "lg:col-span-12"}>
            <SectionHead id="wall-street-heading" title="Wall Street" />
            <WallStreetList picks={wsList} />
          </div>
        </div>
      </section>
    </>
  );
  const moversBlock = (
    <>
      <WallStreetMovers rows={moverRows} stories={moverStories} />
    </>
  );
  // Front page enhancement, Phase 2 (m3Charts): the market board after Top
  // stories, and the Market wrap card above them on a big market day.
  const board = flag("m3Charts") ? await readMarketBoard().catch(() => null) : null;
  const marketBoardBlock = board ? <MarketBoard data={board} /> : null;
  const spy = board?.panels.find((p) => p.symbol === "SPY");
  const marketWrapBlock = board?.wrap ? (
    <MarketWrapCard
      wrap={board.wrap}
      demo={board.demo}
      chart={spy ? summarise(spy.closes, "1M") : null}
    />
  ) : null;
  // Phase 3 blocks (m3Desks / m3Video).
  const desksOn = flag("m3Desks");
  const picksBlock = desksOn ? <EditorsPicksBlock picks={picks} /> : null;
  let chips: BarSet = { items: [], date: null, older: new Set() };
  let chipsWhen: string | null = null;
  if (desksOn) {
    const rows = universe.filter((r) => CHIP_SHARES.includes(r.symbol));
    const day = (r: (typeof rows)[number]) => (r.priced.asOf ?? "").slice(0, 10);
    const latest = rows.map(day).sort().at(-1) ?? "";
    const current = rows.filter((r) => latest && day(r) === latest);
    chips = {
      items: current
        .map((r) => ({
          symbol: r.symbol,
          label: r.name
            .replace(
              /,?\s+(Inc\.?|Corp(oration)?\.?|N\.V\.|Holdings?|Ltd\.?|Co\.?)$/,
              "",
            )
            .replace(/,?\s+(Inc\.?|Corp(oration)?\.?|Ltd\.?)$/, ""),
          changePct: r.changePct,
          date: latest,
        }))
        .sort((a, b) => b.changePct - a.changePct),
      date: latest || null,
      older: new Set(),
    };
    chipsWhen = rowStamp(current.map((r) => rowItemOfStamp(r.symbol, r.priced))).row;
  }
  const techBlock = desksOn ? (
    <TechDesk stories={tech} chips={chips} when={chipsWhen} />
  ) : null;
  // Front page enhancement 7.1–7.2 (m3Funds): Funds and ETFs with the
  // futures and options strip (stored closes, FRED and CFTC data only).
  const fundsBlock = flag("m3Funds") ? (
    <FundsDeskBlock
      desk={await readFundsDesk().catch(() => ({ tabs: [], demo: false }))}
      d={await readDerivatives().catch(() => ({ vol: [], term: null, cot: null }))}
    />
  ) : null;
  // Front page enhancement 8 (m3Sharia): Sharia-compliant finance.
  const shariaBlock = flag("m3Sharia") ? (
    <ShariaBlock
      data={await readSharia().catch(() => ({ rows: [], compare: null, demo: false }))}
      news={islamicFinanceStories(clusters, t, {
        exclude: new Set([
          ...(home.lead ? [home.lead.slug] : []),
          ...home.top.map((c) => c.slug),
          ...picks.map((p) => p.cluster.slug),
          ...tech.map((c) => c.slug),
        ]),
      })}
    />
  ) : null;
  const videos: VideoItem[] = flag("m3Video")
    ? videoSlots(await readVideos(24).catch(() => []), t)
    : [];
  const videoBlock = (i: number) =>
    videos[i] ? <VideoSlot video={videos[i]!} index={i + 1} /> : null;
  const topBlock = (
    <>
      {/* 3. Lead + top stories (content mix) */}
      <section aria-labelledby="top-stories-heading" className="mb-10">
        {flag("homeV3") ? (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 id="top-stories-heading" className="t-h3 font-editorial text-ink">
              Top stories
            </h2>
            <RegionSwitcher current={region} />
          </div>
        ) : (
          <SectionHead id="top-stories-heading" title="Top stories" />
        )}
        {home.lead ? (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="t-micro text-ink-3 mb-2">
                {home.leadLabel ?? label(home.lead)}
              </p>
              <StoryCard cluster={home.lead} variant="lead" priority={m2order} />
            </div>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-5">
              {home.top.map((c) => (
                <div key={c.slug} className="flex flex-col">
                  <p className="t-micro text-ink-3 mb-2">
                    {home.leadLabels.get(c.slug) ??
                      (home.topFill.has(c.slug)
                        ? `Also today · ${label(c)}`
                        : label(c))}
                  </p>
                  <StoryCard cluster={c} variant="card" />
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="border-hairline text-ink-3 rounded-[8px] border px-4 py-16 text-center text-[14px]">
            No new stories in the last 24 hours. The wire updates as sources publish.
          </p>
        )}
      </section>
    </>
  );
  const watchBlock = (
    <>
      {/* v3 Phase 6 (uxV3): this browser's watchlist; nothing until a symbol is added. */}
      {flag("uxV3") ? <WatchlistRail /> : null}
    </>
  );
  const marketsNowBlock = (
    <>
      {/* 4. Markets Now */}
      <MarketsNow currency={currency} />
    </>
  );
  const edgeBlock = (
    <>
      {/* 5. Mizaan Edge: the Original, the latest analysis and the briefings */}
      <section aria-labelledby="edge-section-heading" className="mb-10">
        <SectionHead
          id="edge-section-heading"
          title="Mizaan Edge"
          href="/analysis"
          link="All analysis"
        />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* The Original leads the page above; the band keeps analysis + briefings. */}
          <div className="lg:col-span-12">
            {/* Mizaan 2.0 §9.4: the Original leads Mizaan Edge (the page leads
                with the top story). */}
            {m2order && original ? (
              <div className="mb-6">
                <OriginalCard original={original} headingAs="h3" />
              </div>
            ) : null}
            <EdgeBand heading={false} />
            {/* v3 L8 (analysisV3): the briefings' own content, not just links. */}
            {flag("analysisV3") ? <EdgeBriefings clusters={clusters} now={t} /> : null}
            <ul className="text-ink-2 flex flex-wrap gap-x-5 gap-y-2 text-[13px]">
              <li>
                <Link href="/briefing" className="hover:text-brand">
                  Morning Brief <span aria-hidden>→</span>
                </Link>
              </li>
              <li>
                <Link href="/briefing/evening" className="hover:text-brand">
                  Evening Wrap <span aria-hidden>→</span>
                </Link>
              </li>
              <li>
                <Link href="/briefing/outlook" className="hover:text-brand">
                  Weekly Outlook <span aria-hidden>→</span>
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
  const videosBlock = (
    <>
      {/* v3 Phase 5 (videoV3): official videos (L8: the homepage had none). */}
      {flag("videoV3") ? <HomeWatch /> : null}
    </>
  );
  const regionsBlock = (
    <>
      {/* 6. Regional rails */}
      {home.regions.length > 0 ? (
        <section
          aria-labelledby="regions-heading"
          className="border-hairline mb-10 border-t pt-8"
        >
          <SectionHead id="regions-heading" title="By region" />
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-5">
            {home.regions.map((r) => (
              <RailColumn
                key={r.rail.id}
                title={r.rail.label}
                href={`/region/${r.rail.id}`}
                stories={r.stories}
                fill={r.fill}
              />
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
  const sectorsBlock = (
    <>
      {/* 7. Sector rails */}
      {home.sectors.length > 0 ? (
        <section
          aria-labelledby="sectors-heading"
          className="border-hairline mb-10 border-t pt-8"
        >
          <SectionHead id="sectors-heading" title="By sector" />
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-5">
            {home.sectors.map((r) => (
              <RailColumn
                key={r.rail.id}
                title={r.rail.label}
                href={r.rail.href}
                stories={r.stories}
              />
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
  const dealsBlock = (
    <>
      {/* 8. Deal rails */}
      {home.deals.length > 0 ? (
        <section
          aria-labelledby="deals-heading"
          className="border-hairline mb-10 border-t pt-8"
        >
          <SectionHead
            id="deals-heading"
            title="Deals"
            href="/deals"
            link="All deals"
          />
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            {home.deals.map((r) => (
              <RailColumn
                key={r.rail.id}
                title={r.rail.label}
                href={`/news/section/${r.rail.id}`}
                stories={r.stories}
              />
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
  const sportsBlock = (
    <>
      {/* 9. Sports, business of sport first */}
      {home.sports.length > 0 ? (
        <section
          aria-labelledby="sports-heading"
          className="border-hairline mb-10 border-t pt-8"
        >
          <SectionHead
            id="sports-heading"
            title="Sports"
            href="/news/section/sports"
            link="All sports"
          />
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {home.sports.map((c) => (
              <StoryCard key={c.slug} cluster={c} variant="card" />
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
  // Front page enhancement 6.4 (m3Desks): a Calendar group with no stored
  // dates is hidden, and the block never says "coming soon".
  const upcomingReleases = (releases?.releases ?? []).filter((r) => {
    const at = Date.parse(r.at);
    return at >= t - 3_600_000 && at <= t + 7 * 86_400_000;
  }).length;
  const deskCalendarBlock =
    upcomingReleases + earnings.length + ipos.length + home.trending.length > 0 ? (
      <div className="border-hairline mb-10 grid grid-cols-1 gap-8 border-t pt-8 lg:grid-cols-12">
        {upcomingReleases + earnings.length + ipos.length > 0 ? (
          <section aria-labelledby="calendar-heading" className="lg:col-span-6">
            <SectionHead
              id="calendar-heading"
              title="Calendar"
              href="/briefing/outlook"
              link="Week ahead"
            />
            {upcomingReleases > 0 ? (
              <div className="mb-4">
                <p className="t-micro text-ink-3 mb-2">
                  Economic releases · next 7 days
                </p>
                <ReleaseList stored={releases ?? null} now={t} limit={6} />
              </div>
            ) : null}
            {earnings.length + ipos.length > 0 ? (
              <>
                <ul className="text-ink-2 space-y-1.5 text-[13px]">
                  {earnings.map((e) => (
                    <li key={`${e.symbol}-${e.date}`}>
                      <span className="tnum text-ink-3">{dateLabel(e.date)}</span> ·
                      Earnings ·{" "}
                      <Link href={`/quote/${e.symbol}`} className="hover:text-brand">
                        {e.symbol} {instrumentBySymbol(e.symbol)?.name ?? ""}
                      </Link>
                    </li>
                  ))}
                  {ipos.map((i) => (
                    <li key={`${i.symbol ?? i.name}-${i.date}`}>
                      <span className="tnum text-ink-3">{dateLabel(i.date)}</span> · IPO
                      · {i.name ?? i.symbol}
                      {i.exchange ? ` (${i.exchange})` : ""}
                    </li>
                  ))}
                </ul>
                {calendar ? (
                  <p className="text-ink-4 mt-3 text-[11px]">
                    US listings · fetched {formatAsOf(calendar.fetchedAt)}.{" "}
                    <Link href="/data-sources" className="hover:text-ink underline">
                      Sources and delays
                    </Link>
                  </p>
                ) : null}
              </>
            ) : null}
          </section>
        ) : null}
        {home.trending.length > 0 ? (
          <section aria-labelledby="trending-heading" className="lg:col-span-6">
            <SectionHead id="trending-heading" title="Trending" />
            <ol className="space-y-2">
              {home.trending.map((c, i) => (
                <li key={c.slug} className="flex gap-3">
                  <span className="tnum text-ink-3 w-5 shrink-0 text-[13px]">
                    {i + 1}
                  </span>
                  <Link
                    href={`/news/${c.slug}`}
                    className="text-ink hover:text-brand text-[14px] leading-snug font-semibold"
                  >
                    {c.title}
                    <span className="text-ink-3 ml-2 text-[12px] font-normal">
                      {c.sourceCount} {c.sourceCount === 1 ? "source" : "sources"} ·{" "}
                      {storyAgeLabel(c.section, c.eventTime)}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
            <p className="text-ink-4 mt-3 text-[11px]">
              Most widely covered in the last 24 hours.
            </p>
          </section>
        ) : null}
      </div>
    ) : null;
  const calendarBlock = desksOn ? (
    deskCalendarBlock
  ) : (
    <>
      {/* 10. Calendars (stored data only) and 11. Trending */}
      <div className="border-hairline mb-10 grid grid-cols-1 gap-8 border-t pt-8 lg:grid-cols-12">
        {/* v3 L8 (trustV3): with no stored calendar at all the module is
            hidden rather than shown as an empty box. */}
        {trust && !calendar ? null : (
          <section aria-labelledby="calendar-heading" className="lg:col-span-6">
            <SectionHead
              id="calendar-heading"
              title="Calendar"
              href="/briefing/outlook"
              link="Week ahead"
            />
            {releases !== undefined ? (
              <div className="mb-4">
                <p className="t-micro text-ink-3 mb-2">
                  Economic releases · next 7 days
                </p>
                <ReleaseList stored={releases} now={t} limit={6} />
              </div>
            ) : null}
            {earnings.length === 0 && ipos.length === 0 ? (
              trust && calendar ? (
                <p className="text-ink-3 text-[13px]">
                  No earnings from covered companies in the next {EARNINGS_AHEAD_DAYS}{" "}
                  days and no US IPOs in the next {IPO_AHEAD_DAYS} days. Checked{" "}
                  {formatAsOf(calendar.fetchedAt)}.
                </p>
              ) : (
                <p className="text-ink-3 text-[13px]">
                  {flag("m2Ws1")
                    ? "Earnings and IPO dates coming soon."
                    : "The earnings and IPO calendars appear here once the data job has stored them."}
                </p>
              )
            ) : (
              <ul className="text-ink-2 space-y-1.5 text-[13px]">
                {earnings.map((e) => (
                  <li key={`${e.symbol}-${e.date}`}>
                    <span className="tnum text-ink-3">{dateLabel(e.date)}</span> ·
                    Earnings ·{" "}
                    <Link href={`/quote/${e.symbol}`} className="hover:text-brand">
                      {e.symbol} {instrumentBySymbol(e.symbol)?.name ?? ""}
                    </Link>
                  </li>
                ))}
                {ipos.map((i) => (
                  <li key={`${i.symbol ?? i.name}-${i.date}`}>
                    <span className="tnum text-ink-3">{dateLabel(i.date)}</span> · IPO ·{" "}
                    {i.name ?? i.symbol}
                    {i.exchange ? ` (${i.exchange})` : ""}
                  </li>
                ))}
              </ul>
            )}
            <p className="text-ink-4 mt-3 text-[11px]">
              {calendar
                ? `US listings · Source Finnhub · fetched ${formatAsOf(calendar.fetchedAt)}. `
                : ""}
              {flag("m2Ws1")
                ? "Economic releases and GCC IPO dates coming soon."
                : "Economic data releases and GCC IPOs need a licensed calendar Mizaan does not have yet."}
            </p>
          </section>
        )}
        {home.trending.length > 0 ? (
          <section aria-labelledby="trending-heading" className="lg:col-span-6">
            <SectionHead id="trending-heading" title="Trending" />
            <ol className="space-y-2">
              {home.trending.map((c, i) => (
                <li key={c.slug} className="flex gap-3">
                  <span className="tnum text-ink-3 w-5 shrink-0 text-[13px]">
                    {i + 1}
                  </span>
                  <Link
                    href={`/news/${c.slug}`}
                    className="text-ink hover:text-brand text-[14px] leading-snug font-semibold"
                  >
                    {c.title}
                    <span className="text-ink-3 ml-2 text-[12px] font-normal">
                      {c.sourceCount} {c.sourceCount === 1 ? "source" : "sources"}
                      {m2order ? ` · ${storyAgeLabel(c.section, c.eventTime)}` : ""}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
            <p className="text-ink-4 mt-3 text-[11px]">
              Most widely covered in the last 24 hours.
            </p>
          </section>
        ) : null}
      </div>
    </>
  );
  const newsletterBlock = (
    <>
      {/* 12. Morning Brief sign-up */}
      <section
        aria-labelledby="newsletter-heading"
        className="border-hairline mb-10 border-t pt-8"
      >
        <SectionHead id="newsletter-heading" title="The Morning Brief" />
        <div className="max-w-[46ch]">
          <NewsletterSignup source="home" />
        </div>
      </section>
    </>
  );

  const m2WallStreet =
    home.wallStreet.length > 0 ? (
      <section aria-labelledby="wall-street-heading" className="mb-10">
        <SectionHead id="wall-street-heading" title="Wall Street" />
        <WallStreetList picks={home.wallStreet} />
      </section>
    ) : null;
  const m2Edge = edgeBlock;
  const gccRails = home.regions.filter((r) => r.rail.bucket !== "global");
  const globalRails = home.regions.filter((r) => r.rail.bucket === "global");
  const m2GccDesk =
    gccRails.length > 0 ? (
      <section
        aria-labelledby="gcc-desk-heading"
        className="border-hairline mb-10 border-t pt-8"
      >
        <SectionHead id="gcc-desk-heading" title="GCC desk" />
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {gccRails.map((r) => (
            <RailColumn
              key={r.rail.id}
              title={r.rail.label}
              href={`/region/${r.rail.id}`}
              stories={r.stories}
              fill={r.fill}
            />
          ))}
        </div>
      </section>
    ) : null;
  const m2GlobalDesk =
    globalRails.length + home.sectors.length > 0 ? (
      <section
        aria-labelledby="global-desk-heading"
        className="border-hairline mb-10 border-t pt-8"
      >
        <SectionHead
          id="global-desk-heading"
          title="Global desk"
          href="/region/global"
          link="All global"
        />
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-5">
          {globalRails.map((r) => (
            <RailColumn
              key={r.rail.id}
              title={r.rail.label}
              href={`/region/${r.rail.id}`}
              stories={r.stories}
              fill={r.fill}
            />
          ))}
          {home.sectors.map((r) => (
            <RailColumn
              key={r.rail.id}
              title={r.rail.label}
              href={r.rail.href}
              stories={r.stories}
            />
          ))}
        </div>
      </section>
    ) : null;

  // Front page v2 (§8): market strip (layout) → Breaking bar → Lead Stack →
  // 5 Things → Markets dashboard → Middle East desk → Deals → Calendar →
  // existing rails (unchanged content) → newsletter.
  if (frontPage)
    return (
      <div className="pt-8">
        {headerBlock}
        {frontPage.breaking}
        <LiveTicker
          items={live}
          now={now}
          loop={!flag("m2Ws1") && (!trust || live.length >= LIVE_MIN_LOOP)}
        />
        {frontPage.lead}
        {frontPage.five}
        {watchBlock}
        {marketsNowBlock}
        {m2order ? m2GccDesk : regionsBlock}
        {dealsBlock}
        {calendarBlock}
        {m2order ? m2Edge : edgeBlock}
        {m2order ? m2WallStreet : null}
        {moversBlock}
        {m2order ? m2GlobalDesk : sectorsBlock}
        {videosBlock}
        {sportsBlock}
        {newsletterBlock}
      </div>
    );

  // Mizaan 2.0 §9.4 (m2Ws6): market strip (layout) → lead story with its
  // chart → Top 5 → Markets now → Wall Street → Mizaan Edge → GCC desk →
  // Global desk → Deals → Calendar → Sports → Newsletter. Off: as before.
  if (m2order)
    return (
      <div className="pt-8">
        {headerBlock}
        {breakingBlock}
        {marketWrapBlock}
        {topBlock}
        {marketBoardBlock}
        {desksOn ? (
          // Front page enhancement 6.1 (m3Desks): the brief's page order.
          <>
            {watchBlock}
            {marketsNowBlock}
            {picksBlock}
            {videoBlock(0)}
            {m2WallStreet}
            {moversBlock}
            {techBlock}
            {fundsBlock}
            {m2Edge}
            {videoBlock(1)}
            {shariaBlock}
            {m2GccDesk}
            {m2GlobalDesk}
            {videoBlock(2)}
            {dealsBlock}
            {calendarBlock}
            {sportsBlock}
            {newsletterBlock}
          </>
        ) : null}
        {desksOn ? null : (
          <>
            {watchBlock}
            {marketsNowBlock}
            {m2WallStreet}
            {moversBlock}
            {m2Edge}
            {videosBlock}
            {m2GccDesk}
            {m2GlobalDesk}
            {dealsBlock}
            {calendarBlock}
            {sportsBlock}
            {newsletterBlock}
          </>
        )}
      </div>
    );

  return (
    <div className="pt-8">
      {headerBlock}
      {breakingBlock}
      {wallStreetBlock}
      {moversBlock}
      {topBlock}
      {watchBlock}
      {marketsNowBlock}
      {edgeBlock}
      {videosBlock}
      {regionsBlock}
      {sectorsBlock}
      {dealsBlock}
      {sportsBlock}
      {calendarBlock}
      {newsletterBlock}
    </div>
  );
}
