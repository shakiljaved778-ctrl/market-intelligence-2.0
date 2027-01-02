import { railsFirst, type RegionPref } from "@/lib/news/region-pref";
import { flag } from "@/lib/flags";
import {
  REGION_RAILS,
  SECTOR_RAILS,
  type RegionRail,
  type SectorRail,
} from "@/content/home-rails";
import { maxAgeHours } from "@/lib/curation/freshness";
import { isFinancialSection, visibleSections } from "@/lib/curation/section";
import { materiality, TOP_STORY_MIN } from "@/lib/news/materiality";
import {
  geoTags,
  logDeviations,
  MIX_CONFIG,
  mixedTop,
  withinHours,
  type Bucket,
  type MixConfig,
} from "@/lib/news/mix";
import type { WireCluster } from "@/lib/news/read";
import { keptOutOfTopStories } from "@/content/top-stories";
import { isRoutine } from "@/lib/news/desks";
import {
  FRONT_PAGE_CONFIG,
  selectFrontPage,
  type FrontPageSelection,
} from "@/lib/news/front-page";
import {
  financialLeadPicks,
  globalTopFill,
  FINANCIAL_LEAD_CONFIG,
  type FinancialLeadPick,
} from "@/lib/ranking/financial-lead";
import {
  selectWallStreet,
  WALL_STREET_CONFIG,
  type WallStreetConfig,
  type WallStreetPick,
} from "@/lib/news/wall-street";

/**
 * Homepage v2 (global repositioning Phase 5, brief §7.1). PURE: from the
 * ranked wire to every story slot, in page order, each story once:
 *
 *  2. Wall Street (owner request, 2026-12-01): the biggest US market news,
 *     after the Mizaan Original — picked FIRST and outside the content mix
 *     (lib/news/wall-street.ts); the mix applies to everything below it;
 *  3. lead + TOP_COUNT top stories — the content mix (6 h, then up to 24 h);
 *     a current editor's pick keeps the lead;
 *  6. regional rails (Global, Qatar, UAE, Saudi, Middle East) by primary geo tag;
 *  7. sector rails (Banking & Finance, Energy & Commodities, Companies &
 *     Earnings, Economy & Policy, Tech & AI);
 *  8. deal rails (Private Equity, Investment Banking, Venture Capital);
 *  9. Sports, business-of-sport first;
 * 11. Trending: the most widely covered stories not shown above.
 *
 * Rails 6, 7 and 11 use the homepage window (24 h); deal rails reach back
 * DEAL_MAX_AGE_H (deal news is rarer) and Sports keeps its section window. A
 * rail with nothing fresh is omitted — never padded with older stories.
 */
export const TOP_COUNT = 4;
export const RAIL_SIZE = 4;
/** Mizaan 2.0 (#19): fewest on-topic items a region rail shows before it is topped up. */
export const REGION_MIN = 3;
/** The regions a short Gulf rail borrows from, nearest first. */
const NEAREST: Partial<Record<Bucket, Bucket[]>> = {
  qatar: ["uae", "saudi", "mena"],
  uae: ["qatar", "saudi", "mena"],
  saudi: ["uae", "qatar", "mena"],
  mena: ["qatar", "uae", "saudi"],
};
export const DEAL_RAIL_SIZE = 3;
export const SPORTS_SIZE = 4;
export const TRENDING_SIZE = 5;
/** Deal news is rarer: deal rails reach back a week (as the earlier Deals band did). */
export const DEAL_MAX_AGE_H = 168;

export const DEAL_SECTIONS: readonly { id: string; label: string }[] = [
  { id: "privateequity", label: "Private Equity" },
  { id: "ibanking", label: "Investment Banking" },
  { id: "venture", label: "Venture Capital" },
];

export interface Rail<R> {
  rail: R;
  stories: WireCluster[];
  /** Mizaan 2.0 (#19): nearby-region stories that top up a short rail. */
  fill?: WireCluster[];
}

export interface HomeV2 {
  wallStreet: WallStreetPick[];
  lead: WireCluster | null;
  leadLabel: string | null;
  top: WireCluster[];
  /**
   * Mizaan 2.0 (5.2, owner decision 10 Dec 2026): slugs of Top stories that
   * did not reach TOP_STORY_MIN and fill the block because fewer passed. Shown
   * after the stories that passed, under "Also today".
   */
  topFill: Set<string>;
  /**
   * Financial lead rule (owner, 2026-12-17): labels ("Global · IPO") of the
   * stories that open the page because they are the most impactful global
   * financial news. Empty when the rule is off or nothing qualifies.
   */
  leadLabels: Map<string, string>;
  bucketOf: Map<WireCluster, Bucket>;
  regions: Rail<RegionRail>[];
  sectors: Rail<SectorRail>[];
  deals: Rail<{ id: string; label: string }>[];
  sports: WireCluster[];
  trending: WireCluster[];
}

const HOUR = 3_600_000;
const ageH = (c: WireCluster, now: number) => (now - Date.parse(c.eventTime)) / HOUR;

export function buildHomeV2(
  ranked: WireCluster[],
  opts: {
    now: number;
    featured?: { cluster: WireCluster; label: string } | null;
    config?: MixConfig;
    /** Latest signed % move per ticker (stored quotes), for "big mover" stories. */
    movers?: ReadonlyMap<string, number>;
    wallStreetConfig?: WallStreetConfig;
    /** v3 Phase 6 B2 (homeV3): the reader's region; its rail comes first. */
    regionPref?: RegionPref;
    /** Source id → tier, for the financial lead rule's source weighting. */
    sourceKinds?: Readonly<Record<string, string>>;
  },
): HomeV2 {
  const cfg = opts.config ?? MIX_CONFIG;
  const now = opts.now;
  const visible = new Set(visibleSections().map((s) => s.id));
  const pool = ranked.filter((c) => visible.has(c.section) && c.section !== "eureka");
  // v3 L7 (contentV3): sport fills the Sports rail only — it does not count
  // towards the regional finance mix or fill the region rails.
  const financeMix = flag("contentV3");
  // Mizaan 2.0 (#4, #19; 5.2): finance blocks never show sport, science,
  // culture or lifestyle — those keep their own sections and rails.
  const m2 = flag("m2Ws1");
  const mixable = (c: WireCluster) =>
    m2 ? isFinancialSection(c.section) : !financeMix || c.section !== "sports";
  const used = new Set<string>();
  const fresh = (c: WireCluster) => !used.has(c.slug);
  const take = (list: WireCluster[]) => {
    for (const c of list) used.add(c.slug);
    return list;
  };

  const pick =
    opts.featured &&
    ageH(opts.featured.cluster, now) <= cfg.freshness.homepageMaxAgeHours
      ? opts.featured
      : null;
  // Owner decisions (2026-12-17; content/top-stories.ts): RBI notices, SEC
  // press releases or statements, and central-bank speeches, interviews and
  // transcripts never fill the Top stories block, the lead included. They
  // keep their places on the wire and in their sections.
  // Routine notices (auctions, money-market operations, statistical
  // releases, enforcement actions under $10 million, private placements under
  // $25 million; lib/news/desks.ts) are kept out too (owner, 2026-12-18).
  const topOk = (c: WireCluster) => !keptOutOfTopStories(c) && !isRoutine(c);

  // Financial lead rule (owner, 2026-12-17; lib/ranking/financial-lead.ts):
  // the page opens with the most impactful global financial news — a global
  // IPO, a large deal or bank merger, blue-chip results. Chosen before Wall
  // Street so those stories lead instead of sitting lower down the page.
  const finLead: FinancialLeadPick[] = flag("financialLead")
    ? financialLeadPicks(
        pool.filter(
          (c) =>
            c.slug !== pick?.cluster.slug && isFinancialSection(c.section) && topOk(c),
        ),
        { now, sourceKinds: opts.sourceKinds },
      )
    : [];
  // Global first (owner, 2026-12-20): Top stories always opens with at least
  // minGlobalAtTop global stories. When the lead categories leave places
  // empty (a quiet weekend: global wires stop on Friday while Gulf markets
  // trade on Sunday), the most important global financial stories fill them,
  // looking back up to weekendMaxAgeHours. Gulf stories follow.
  if (
    flag("financialLead") &&
    !pick &&
    finLead.length < FINANCIAL_LEAD_CONFIG.minGlobalAtTop
  ) {
    const taken = new Set(finLead.map((p) => p.cluster.slug));
    finLead.push(
      ...globalTopFill(
        pool.filter(
          (c) =>
            !taken.has(c.slug) &&
            isFinancialSection(c.section) &&
            topOk(c) &&
            mixable(c),
        ),
        {
          now,
          need: FINANCIAL_LEAD_CONFIG.minGlobalAtTop - finLead.length,
          // The importance score readers see on the card ("Importance 26/100").
          score: (c) => c.importanceScore,
          sourceKinds: opts.sourceKinds,
        },
      ),
    );
  }
  take(finLead.map((p) => p.cluster));
  const leadLabels = new Map(finLead.map((p) => [p.cluster.slug, p.label]));

  // Wall Street first, outside the mix; an editor's pick keeps its lead slot.
  const wallStreet = selectWallStreet(pool, {
    now,
    movers: opts.movers,
    exclude: new Set([
      ...(pick ? [pick.cluster.slug] : []),
      ...finLead.map((p) => p.cluster.slug),
    ]),
    config: opts.wallStreetConfig ?? WALL_STREET_CONFIG,
    checkLabels: flag("m2Ws1"),
  });
  take(wallStreet.map((p) => p.cluster));

  const preplaced: Bucket[] = [
    ...(pick ? [geoTags(pick.cluster).primary] : []),
    ...finLead.map((p) => geoTags(p.cluster).primary),
  ];
  // Mizaan 2.0 (5.2): top stories need materiality ≥ TOP_STORY_MIN; the lead
  // is the highest-scoring of them with a photo or a chart (a linked
  // instrument). A short block is filled below the gate (see topFill).
  const m2g = flag("m2Ws2");
  const score = (c: WireCluster) => materiality(c, { now, moves: opts.movers }).score;
  const gate = (c: WireCluster) =>
    !m2g || (isFinancialSection(c.section) && score(c) >= TOP_STORY_MIN);
  const mixed = mixedTop(
    pool.filter(
      (c) =>
        c.slug !== pick?.cluster.slug && fresh(c) && mixable(c) && gate(c) && topOk(c),
    ),
    Math.max(0, TOP_COUNT + (pick ? 0 : 1) - finLead.length),
    { now, preplaced, config: cfg },
  );
  logDeviations("home top", mixed.deviations);
  let picks = mixed.picks;
  if (m2g && !pick && finLead.length === 0) {
    // The lead is the highest-scoring fresh financial story with a photo or a
    // linked instrument — from every story, not only those past the Top gate,
    // so the page always opens with a lead.
    const visual = (c: WireCluster) =>
      Boolean(c.imageUrl) || (c.tickers ?? []).length > 0;
    const leadPool = withinHours(pool, cfg.freshness.homepageMaxAgeHours, now).filter(
      (c) => fresh(c) && isFinancialSection(c.section) && topOk(c),
    );
    const best =
      [...leadPool].filter(visual).sort((a, b) => score(b) - score(a))[0] ??
      [...leadPool].sort((a, b) => score(b) - score(a))[0];
    if (best) picks = [best, ...picks.filter((c) => c.slug !== best.slug)];
  }
  // The financial lead stories go first (after an editor's pick), then the
  // content-mix picks, most important first (owner, 2026-12-20: "ranked in
  // terms of importance"). The mix still decides which stories fill them.
  const leadFirst = m2g && !pick && finLead.length === 0 ? picks.slice(0, 1) : [];
  picks = [
    ...finLead.map((p) => p.cluster),
    ...leadFirst,
    ...picks
      .slice(leadFirst.length)
      .sort((a, b) => b.importanceScore - a.importanceScore),
  ];
  // Upgrade brief (2 Jan 2027), A3–A5 (`frontPageGate`): Top stories are
  // chosen from stories that pass the front-page gate, ordered by
  // frontPageScore, with an international lead and at least one strong Gulf
  // story. Fewer stories rather than a lower bar; an editor's pick still
  // takes the lead. The sections below the block are unchanged.
  let gated: FrontPageSelection | null = null;
  if (flag("frontPageGate")) {
    for (const c of [
      ...finLead.map((p) => p.cluster),
      ...wallStreet.map((p) => p.cluster),
    ])
      used.delete(c.slug);
    finLead.length = 0;
    leadLabels.clear();
    gated = selectFrontPage(
      withinHours(pool, FRONT_PAGE_CONFIG.fallbackLeadMaxAgeHours, now).filter(
        (c) => c.slug !== pick?.cluster.slug,
      ),
      { now, sourceKinds: opts.sourceKinds ?? {} },
    );
    const gatedTop = pick
      ? [gated.lead, ...gated.top].filter((c): c is WireCluster => !!c)
      : gated.top;
    picks = pick ? gatedTop : [...(gated.lead ? [gated.lead] : []), ...gatedTop];
    for (const c of picks) used.add(c.slug);
    // Wall Street keeps its block, without the stories now in Top stories.
    const inTop = new Set(picks.map((c) => c.slug));
    wallStreet.splice(
      0,
      wallStreet.length,
      ...wallStreet.filter((p) => !inTop.has(p.cluster.slug)),
    );
    take(wallStreet.map((p) => p.cluster));
  }
  // With the gate on, the lead is the gate's INTERNATIONAL lead (or the last
  // session's wrap), never a promoted Gulf story; none → no lead card.
  const lead = pick?.cluster ?? (gated ? gated.lead : (picks[0] ?? null));
  const top = take(
    gated
      ? (pick ? picks : gated.top).slice(0, FRONT_PAGE_CONFIG.top.max - (lead ? 1 : 0))
      : pick
        ? picks.slice(0, TOP_COUNT)
        : picks.slice(1, TOP_COUNT + 1),
  );
  if (lead) used.add(lead.slug);
  if (gated?.leadLabel && lead && !pick) leadLabels.set(lead.slug, gated.leadLabel);
  // Owner decision (10 Dec 2026, option 2): when fewer than TOP_COUNT stories
  // pass the gate, the block is filled with the next-highest-scoring fresh
  // financial stories, after the ones that passed and marked as fill.
  const topFill = new Set<string>();
  if (m2g && !gated && top.length < TOP_COUNT) {
    const next = withinHours(pool, cfg.freshness.homepageMaxAgeHours, now)
      .filter(
        (c) =>
          fresh(c) &&
          c.slug !== lead?.slug &&
          isFinancialSection(c.section) &&
          topOk(c),
      )
      .sort((a, b) => score(b) - score(a))
      .slice(0, TOP_COUNT - top.length);
    for (const c of take(next)) {
      top.push(c);
      topFill.add(c.slug);
    }
  }

  const day = withinHours(pool, cfg.freshness.homepageMaxAgeHours, now);
  // Owner, 2026-12-18: routine notices stay out of the homepage desks (the
  // region rails of the GCC desk and the region and sector rails of the
  // Global desk) too. They keep their sections and pages.
  const deskOk = (c: WireCluster) => fresh(c) && !isRoutine(c);
  const regions = railsFirst(REGION_RAILS, opts.regionPref ?? "global")
    .map((rail) => ({
      rail,
      stories: take(
        day
          .filter((c) => deskOk(c) && mixable(c) && geoTags(c).primary === rail.bucket)
          .slice(0, RAIL_SIZE),
      ),
      fill: [] as WireCluster[],
    }))
    .filter((r) => r.stories.length > 0);
  // Mizaan 2.0 (#19): a Gulf rail shows at least REGION_MIN on-topic items;
  // a short one is topped up with the nearest region's stories, labelled so.
  if (m2)
    for (const r of regions) {
      const need = REGION_MIN - r.stories.length;
      const near = NEAREST[r.rail.bucket];
      if (need <= 0 || !near) continue;
      r.fill = take(
        day
          .filter((c) => deskOk(c) && mixable(c) && near.includes(geoTags(c).primary))
          .slice(0, need),
      );
    }

  const sectors = SECTOR_RAILS.map((rail) => ({
    rail,
    stories: take(day.filter((c) => deskOk(c) && rail.match(c)).slice(0, RAIL_SIZE)),
  })).filter((r) => r.stories.length > 0);

  const sectionWindow = (id: string) => (c: WireCluster) => {
    const h = maxAgeHours(id);
    return h === null || ageH(c, now) <= h;
  };
  const deals = DEAL_SECTIONS.map((rail) => ({
    rail,
    stories: take(
      pool
        .filter(
          (c) => fresh(c) && c.section === rail.id && ageH(c, now) <= DEAL_MAX_AGE_H,
        )
        .slice(0, DEAL_RAIL_SIZE),
    ),
  })).filter((r) => r.stories.length > 0);

  // Mizaan 2.0 (#5): a government decision about athletes (entry bans,
  // sanctions, visas) is not sport.
  const sportsPolitics = (c: WireCluster) =>
    flag("m2Ws1") &&
    /\b(refus\w*|ban(s|ned)?|sanction\w*|visas?|government|minist\w*|diplomat\w*|admit)\b/i.test(
      `${c.sourceTitle ?? c.title} ${c.dek ?? ""}`,
    );
  const sportsPool = pool.filter(
    (c) =>
      fresh(c) &&
      c.section === "sports" &&
      sectionWindow("sports")(c) &&
      !sportsPolitics(c),
  );
  const sports = take(
    [
      ...sportsPool.filter((c) => c.topics.includes("sports_business")),
      ...sportsPool.filter((c) => !c.topics.includes("sports_business")),
    ].slice(0, SPORTS_SIZE),
  );

  const trending = take(
    day
      .filter(fresh)
      // Mizaan 2.0 (#18): routine notices and non-finance items do not trend.
      .filter((c) => !m2 || (isFinancialSection(c.section) && !isRoutineNotice(c)))
      .sort(
        (a, b) =>
          b.sourceCount - a.sourceCount || b.importanceScore - a.importanceScore,
      )
      .slice(0, TRENDING_SIZE),
  );

  return {
    wallStreet,
    lead,
    leadLabel: pick?.label ?? (lead ? (leadLabels.get(lead.slug) ?? null) : null),
    top,
    topFill,
    leadLabels,
    bucketOf: mixed.bucketOf,
    regions,
    sectors,
    deals,
    sports,
    trending,
  };
}

/** Routine notices (auction results, letters, statements): not "trending". PURE. */
const ROUTINE =
  /\b(auction results?|full auction|cut-?off|letter from|speech by|remarks by|minutes of|statement on|weekly (bulletin|report)|press release no|notification|circular)\b/i;
export function isRoutineNotice(c: WireCluster): boolean {
  return ROUTINE.test(c.sourceTitle ?? c.title);
}
