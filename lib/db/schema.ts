import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
  vector,
} from "drizzle-orm/pg-core";

/**
 * Database schema (§8). Drizzle + pgvector. Migrations are committed.
 *
 * INVARIANT (§10, §17): `articles` has NO body column, ever. We store the
 * headline, dek (≤40 words), link, timestamp and source — never article text.
 */

export const sources = pgTable(
  "sources",
  {
    id: serial("id").primaryKey(),
    // Stable natural key = the id in content/sources.yaml. Upsert target.
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    homepage: text("homepage"),
    feedUrl: text("feed_url"),
    kind: text("kind", { enum: ["rss", "api"] }).notNull(),
    region: text("region"),
    tier: text("tier", { enum: ["wire", "outlet", "regulator", "primary"] }).notNull(),
    trustScore: integer("trust_score").notNull().default(50),
    licenseNote: text("license_note").notNull(),
    active: boolean("active").notNull().default(true),
    lastFetchedAt: timestamp("last_fetched_at", { withTimezone: true }),
    failureCount: integer("failure_count").notNull().default(0),
  },
  (t) => [uniqueIndex("sources_slug_uq").on(t.slug)],
);

export const articles = pgTable(
  "articles",
  {
    id: serial("id").primaryKey(),
    sourceId: integer("source_id")
      .notNull()
      .references(() => sources.id),
    url: text("url").notNull(),
    canonicalUrl: text("canonical_url"),
    headline: text("headline").notNull(),
    /** ≤ 40 words — enforced at ingest and truncated at the formatter (§10). */
    dek: text("dek"),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
    author: text("author"),
    language: text("language"),
    region: text("region"),
    /** Hash of the normalised headline for dedupe. */
    rawHash: text("raw_hash").notNull(),
    entities: jsonb("entities"),
    tickers: text("tickers").array(),
    topics: text("topics").array(),
    embedding: vector("embedding", { dimensions: 384 }),
    isPaywalled: boolean("is_paywalled").notNull().default(false),
    status: text("status", { enum: ["new", "clustered", "discarded"] })
      .notNull()
      .default("new"),
    // NO body column. Ever. (§10, §17)
  },
  (t) => [
    uniqueIndex("articles_url_uq").on(t.url),
    index("articles_published_idx").on(t.publishedAt.desc()),
    index("articles_status_idx").on(t.status),
    index("articles_tickers_gin").using("gin", t.tickers),
    index("articles_embedding_hnsw").using("hnsw", t.embedding.op("vector_cosine_ops")),
  ],
);

export const clusters = pgTable(
  "clusters",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    primaryTopic: text("primary_topic"),
    region: text("region"),
    tickers: text("tickers").array(),
    eventTime: timestamp("event_time", { withTimezone: true }),
    importanceScore: integer("importance_score").notNull().default(0),
    sourceCount: integer("source_count").notNull().default(0),
    articleCount: integer("article_count").notNull().default(0),
    firstSeenAt: timestamp("first_seen_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastUpdatedAt: timestamp("last_updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    status: text("status", { enum: ["forming", "published", "stale"] })
      .notNull()
      .default("forming"),
    // AI-written brief for this cluster (Groq, §13). ORIGINAL content synthesised
    // from the story's facts — never source article text (§10, which governs the
    // articles table). Generated once in the cluster job.
    briefMd: text("brief_md"),
    briefModel: text("brief_model"),
    // Pexels cover photo reference (§13). A URL + attribution only — never body
    // text. Resolved once in the cluster job; absent → the UI draws the SVG cover.
    coverUrl: text("cover_url"),
    coverCredit: text("cover_credit"),
    coverCreditUrl: text("cover_credit_url"),
    // More photos for the story page (owner request, 2026-11-19): up to
    // GALLERY_SIZE further Pexels references (URL + alt + attribution), picked
    // from the same search as the cover and never repeating it.
    coverGallery:
      jsonb("cover_gallery").$type<
        { url: string; alt: string; credit: string; creditUrl: string }[]
      >(),
    // Short headline (owner rule, 2026-12-01: headlines at most 12 words). The
    // source's own headline stays in `title`, untouched; this AI-written short
    // form is shown only while `short_title_for` equals the current `title`
    // (a re-clustered story with a new lead headline gets a new one).
    shortTitle: text("short_title"),
    shortTitleFor: text("short_title_for"),
  },
  (t) => [
    uniqueIndex("clusters_slug_uq").on(t.slug),
    index("clusters_rank_idx").on(t.importanceScore.desc(), t.lastUpdatedAt.desc()),
    index("clusters_tickers_gin").using("gin", t.tickers),
  ],
);

export const clusterArticles = pgTable(
  "cluster_articles",
  {
    clusterId: integer("cluster_id")
      .notNull()
      .references(() => clusters.id),
    articleId: integer("article_id")
      .notNull()
      .references(() => articles.id),
    similarity: real("similarity"),
    isPrimary: boolean("is_primary").notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.clusterId, t.articleId] })],
);

export const recaps = pgTable(
  "recaps",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull(),
    kind: text("kind", {
      enum: ["session_open", "session_close", "weekly", "instrument"],
    }).notNull(),
    bodyMd: text("body_md").notNull(),
    /** Deterministic output, fully reproducible from these inputs (§9). */
    inputs: jsonb("inputs").notNull(),
    templateVersion: text("template_version").notNull(),
    generatedAt: timestamp("generated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("recaps_slug_uq").on(t.slug)],
);

export const instruments = pgTable("instruments", {
  symbol: text("symbol").primaryKey(),
  exchange: text("exchange"),
  name: text("name").notNull(),
  assetClass: text("asset_class").notNull(),
  nativeCurrency: text("native_currency").notNull().default("USD"),
  sector: text("sector"),
  industry: text("industry"),
  country: text("country"),
  isin: text("isin"),
  isShariahCompliant: boolean("is_shariah_compliant"),
  dataDelayMinutes: integer("data_delay_minutes").notNull().default(0),
  active: boolean("active").notNull().default(true),
});

export const quotes = pgTable(
  "quotes",
  {
    symbol: text("symbol")
      .notNull()
      .references(() => instruments.symbol),
    ts: timestamp("ts", { withTimezone: true }).notNull(),
    priceUsd: doublePrecision("price_usd").notNull(),
    nativePrice: doublePrecision("native_price"),
    fxRateUsed: doublePrecision("fx_rate_used").notNull().default(1),
    change: doublePrecision("change"),
    changePct: doublePrecision("change_pct"),
    open: doublePrecision("open"),
    high: doublePrecision("high"),
    low: doublePrecision("low"),
    prevClose: doublePrecision("prev_close"),
    volume: doublePrecision("volume"),
    marketCapUsd: doublePrecision("market_cap_usd"),
    provider: text("provider").notNull(),
    /**
     * The feed's delay in minutes AT FETCH TIME (0 = real-time, 15 = delayed,
     * 1440 = end-of-day). Stored per quote so a delayed price read back from
     * Postgres is never presented as real-time. Null on rows written before
     * this column existed.
     */
    delayMinutes: integer("delay_minutes"),
  },
  (t) => [
    primaryKey({ columns: [t.symbol, t.ts] }),
    index("quotes_symbol_idx").on(t.symbol),
  ],
);

export const candlesDaily = pgTable(
  "candles_daily",
  {
    symbol: text("symbol")
      .notNull()
      .references(() => instruments.symbol),
    date: date("date").notNull(),
    o: doublePrecision("o").notNull(),
    h: doublePrecision("h").notNull(),
    l: doublePrecision("l").notNull(),
    c: doublePrecision("c").notNull(),
    v: doublePrecision("v"),
    adjClose: doublePrecision("adj_close"),
    /** Which provider supplied this bar — shown as the chart's source. */
    provider: text("provider"),
  },
  (t) => [primaryKey({ columns: [t.symbol, t.date] })],
);

export const fundamentals = pgTable(
  "fundamentals",
  {
    symbol: text("symbol")
      .notNull()
      .references(() => instruments.symbol),
    ts: timestamp("ts", { withTimezone: true }).notNull(),
    peRatio: doublePrecision("pe_ratio"),
    pegRatio: doublePrecision("peg_ratio"),
    priceToSales: doublePrecision("price_to_sales"),
    priceToBook: doublePrecision("price_to_book"),
    grossMargin: doublePrecision("gross_margin"),
    operatingMargin: doublePrecision("operating_margin"),
    netMargin: doublePrecision("net_margin"),
    returnOnEquity: doublePrecision("return_on_equity"),
    returnOnAssets: doublePrecision("return_on_assets"),
    debtToEquity: doublePrecision("debt_to_equity"),
    currentRatio: doublePrecision("current_ratio"),
    dividendYield: doublePrecision("dividend_yield"),
    payoutRatio: doublePrecision("payout_ratio"),
    provider: text("provider").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.symbol, t.ts] }),
    index("fundamentals_symbol_idx").on(t.symbol),
  ],
);

export const fxRates = pgTable(
  "fx_rates",
  {
    base: text("base").notNull(),
    quote: text("quote").notNull(),
    date: date("date").notNull(),
    rate: doublePrecision("rate").notNull(),
    source: text("source").notNull(),
  },
  (t) => [primaryKey({ columns: [t.base, t.quote, t.date] })],
);

export const macroSeries = pgTable("macro_series", {
  id: text("id").primaryKey(), // e.g. 'FRED:CPIAUCSL'
  name: text("name").notNull(),
  unit: text("unit"),
  frequency: text("frequency"),
  source: text("source").notNull(),
  region: text("region"),
  description: text("description"),
});

export const macroObs = pgTable(
  "macro_obs",
  {
    seriesId: text("series_id")
      .notNull()
      .references(() => macroSeries.id),
    date: date("date").notNull(),
    value: doublePrecision("value"),
  },
  (t) => [
    primaryKey({ columns: [t.seriesId, t.date] }),
    index("macro_obs_series_date_idx").on(t.seriesId, t.date.desc()),
  ],
);

export const calendarEvents = pgTable("calendar_events", {
  id: serial("id").primaryKey(),
  kind: text("kind", { enum: ["earnings", "macro", "ipo", "dividend"] }).notNull(),
  ts: timestamp("ts", { withTimezone: true }).notNull(),
  symbol: text("symbol"),
  seriesId: text("series_id"),
  title: text("title").notNull(),
  consensus: doublePrecision("consensus"),
  actual: doublePrecision("actual"),
  previous: doublePrecision("previous"),
  importance: integer("importance").notNull().default(0),
});

/**
 * Short videos from official institutions' YouTube channels (owner choice,
 * 2026-11-19). References only — id, title, time, thumbnail URL — never a
 * description or transcript. Filled by the macro job from content/videos.yaml.
 */
export const videos = pgTable(
  "videos",
  {
    videoId: text("video_id").primaryKey(),
    /** Channel id from content/videos.yaml (e.g. "federal-reserve"). */
    channel: text("channel").notNull(),
    title: text("title").notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }).notNull(),
    thumbnailUrl: text("thumbnail_url").notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("videos_published_idx").on(t.publishedAt.desc())],
);

/**
 * The newest video of each official channel's uploads playlist (keyless, via
 * YouTube oEmbed; owner request, 2026-11-20) — so each channel card shows the
 * latest video's picture and title. References only; refreshed every 6 hours.
 */
export const videoPlaylists = pgTable("video_playlists", {
  /** Channel id from content/videos.yaml (e.g. "federal-reserve"). */
  channel: text("channel").primaryKey(),
  listId: text("list_id").notNull(),
  latestVideoId: text("latest_video_id").notNull(),
  latestTitle: text("latest_title").notNull(),
  thumbnailUrl: text("thumbnail_url").notNull(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Stock photo sets the pages draw on (owner request, 2026-11-20: no blank
 * cards): a filler pool per section ("filler:markets", "filler:gcc", …) and
 * one cover per authored Eureka explainer ("eureka:<id>"). Written by the
 * cluster job from Pexels; pages only read. References only (URL + credit).
 */
export const photoSets = pgTable("photo_sets", {
  key: text("key").primaryKey(),
  photos: jsonb("photos")
    .$type<{ url: string; credit: string; creditUrl: string }[]>()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Mizaan Originals — broad, AI-written overview pieces that lead the homepage
 * (owner request, 2026-11-20). ORIGINAL prose synthesised by the cluster job
 * from cited reports (never source text, §10); labelled AI-written in the UI.
 */
export const originals = pgTable(
  "originals",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull(),
    /** What the piece covers, e.g. "global-markets". */
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    dek: text("dek").notNull(),
    bodyMd: text("body_md").notNull(),
    /** The cited reports: headline, outlet, link, and our story page. */
    sources: jsonb("sources")
      .$type<{ title: string; source: string; url: string; slug: string | null }[]>()
      .notNull(),
    model: text("model").notNull(),
    coverUrl: text("cover_url"),
    coverCredit: text("cover_credit"),
    coverCreditUrl: text("cover_credit_url"),
    publishedAt: timestamp("published_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("originals_slug_uq").on(t.slug),
    index("originals_published_idx").on(t.publishedAt.desc()),
  ],
);

/**
 * Mizaan Edge analysis pieces (global repositioning, Phase 4). ORIGINAL AI
 * analysis synthesised from two or more cited reports plus stored market data,
 * written by the scheduled job next to the Mizaan Original. A piece that fails
 * the verification pass is stored with status "review" and never shown; only
 * "published" pieces reach the site. Additive table — nothing else changes.
 */
export const analyses = pgTable(
  "analyses",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull(),
    /** "published" (on the site) or "review" (held for an editor). */
    status: text("status").notNull(),
    /** "gulf" (global story, Gulf impact lens) or "global" (Gulf story, global lens). */
    lens: text("lens").notNull(),
    /** The story the piece analyses (its /news page). */
    clusterSlug: text("cluster_slug").notNull(),
    title: text("title").notNull(),
    takeaways: jsonb("takeaways").$type<string[]>().notNull(),
    bodyMd: text("body_md").notNull(),
    sources: jsonb("sources")
      .$type<{ title: string; source: string; url: string; publishedAt: string }[]>()
      .notNull(),
    /** Markets Now keys whose stored values show as the market-reaction chips. */
    marketKeys: jsonb("market_keys").$type<string[]>().notNull(),
    /** Verification findings (empty when it passed). */
    issues: jsonb("issues").$type<string[]>().notNull(),
    /** Figures on which the sources disagree, stated in the piece. */
    conflicts: jsonb("conflicts").$type<string[]>().notNull(),
    model: text("model").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("analyses_slug_uq").on(t.slug),
    index("analyses_status_created_idx").on(t.status, t.createdAt.desc()),
  ],
);

export const jobRuns = pgTable(
  "job_runs",
  {
    id: serial("id").primaryKey(),
    job: text("job").notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    itemsIn: integer("items_in"),
    itemsOut: integer("items_out"),
    outcome: text("outcome", { enum: ["ok", "partial", "error"] }),
    error: text("error"),
  },
  // Mizaan 2.0 WS8: the last run of one job is an index lookup (the feed
  // freshness monitor reads it per job). Additive index.
  (t) => [index("job_runs_job_id_idx").on(t.job, t.id)],
);

/*
 * V2 seam (§16): a `briefs` table will slot in after ranking, persisting
 * model_id, prompt_version, source_article_ids, generated_at and guardrail
 * results. Nothing writes to it in V1 — design the audit trail, build none of it.
 */

export const enableVectorExtension = sql`CREATE EXTENSION IF NOT EXISTS vector;`;

/**
 * Durable copies of job outputs that pages read (v3 Phase 1, L8, 3 Dec 2026).
 * Without a shared KV store each server instance has its own memory cache, so
 * a value only kept in KV (the earnings and IPO calendars) reads as empty on
 * most instances. The job writes the same copy here; pages fall back to it.
 * One row per key, replaced on each refresh. Additive table.
 */
export const snapshots = pgTable("snapshots", {
  key: text("key").primaryKey(),
  payload: jsonb("payload").notNull(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull(),
});

/**
 * v3 Phase 3 (part B): the entity index. An entity is a company, central bank,
 * regulator, institution, index, commodity or country (lib/entities/extract.ts,
 * rules only). `story_entities` links a story (by slug, so it survives
 * re-clustering) to each entity, with the story's headline and time kept so an
 * entity page can list coverage older than the wire window. Additive tables,
 * filled by the cluster job.
 */
export const entities = pgTable("entities", {
  slug: text("slug").primaryKey(),
  name: text("name").notNull(),
  kind: text("kind").notNull(),
  ticker: text("ticker"),
});

export const storyEntities = pgTable(
  "story_entities",
  {
    storySlug: text("story_slug").notNull(),
    entitySlug: text("entity_slug").notNull(),
    title: text("title").notNull(),
    eventTime: timestamp("event_time", { withTimezone: true }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.storySlug, t.entitySlug] }),
    index("story_entities_entity_time_idx").on(t.entitySlug, t.eventTime),
  ],
);

/**
 * v3 Phase 7B (`distV3`, brief §12.3): the public corrections log, written from
 * the admin queue (/admin/corrections). Append-only by design: a correction is
 * never edited or removed; a later correction can correct an earlier one.
 * Additive table.
 */
export const corrections = pgTable(
  "corrections",
  {
    id: serial("id").primaryKey(),
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
    /** Headline of the story corrected, as shown when corrected. */
    headline: text("headline").notNull(),
    /** What was wrong and what changed. */
    note: text("note").notNull(),
    /** The corrected story's slug, when it is a Mizaan story page. */
    storySlug: text("story_slug"),
  },
  (t) => [index("corrections_issued_idx").on(t.issuedAt)],
);

/**
 * Mizaan 2.0 §10.1 (`m2Accounts`): reader accounts. An account is an email
 * address and nothing more; there is no password. `plan` changes only through
 * payments (WS7 part 3) or an operator. Additive table.
 */
export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    /** Lower-case. */
    email: text("email").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    plan: text("plan").notNull().default("free"),
    /** Newsletter ids the reader chose (content/account.ts NEWSLETTERS). */
    newsletters: jsonb("newsletters").$type<string[]>().notNull().default([]),
    /**
     * WS7 part 3 (`m2Payments`): when a paid plan ends. Null = no end date (a
     * Stripe subscription, ended by its webhook, or an operator grant). A
     * MyFatoorah payment buys one month, so it sets this. After it, the
     * account is read as Free.
     */
    planUntil: timestamp("plan_until", { withTimezone: true }),
    /** Who set the plan: "stripe", "myfatoorah" or "operator". */
    planSource: text("plan_source"),
    /** The provider's reference (Stripe subscription id, MyFatoorah payment id). */
    billingRef: text("billing_ref"),
  },
  (t) => [uniqueIndex("users_email_uq").on(t.email)],
);

/**
 * §10.2: saved watchlists. One row per symbol; `list` names the list (a free
 * account has one, "Watchlist"). Additive table.
 */
export const watchlistItems = pgTable(
  "watchlist_items",
  {
    userId: integer("user_id")
      .notNull()
      .references(() => users.id),
    list: text("list").notNull().default("Watchlist"),
    symbol: text("symbol").notNull(),
    addedAt: timestamp("added_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.list, t.symbol] })],
);

/**
 * §10.2: email alerts. kind "price" = a daily move of at least `thresholdPct`
 * in `target` (a symbol); "news" = a new story naming `target` (an entity
 * slug); "filing" = a new SEC filing story tagged `target` (a symbol).
 * `lastKey` is what last fired, so nothing is sent twice. Additive table.
 */
export const alerts = pgTable(
  "alerts",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id),
    kind: text("kind", { enum: ["price", "news", "filing"] }).notNull(),
    target: text("target").notNull(),
    thresholdPct: real("threshold_pct"),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastFiredAt: timestamp("last_fired_at", { withTimezone: true }),
    lastKey: text("last_key"),
  },
  (t) => [
    index("alerts_user_idx").on(t.userId),
    index("alerts_active_idx").on(t.active),
  ],
);
