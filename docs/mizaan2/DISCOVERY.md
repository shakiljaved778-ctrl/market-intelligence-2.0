# Mizaan 2.0 — Step 0 discovery

Read-only audit of the repository and of production (www.mizaan.tech), 10 Dec
2026, 06:40–07:30 UTC. Main is at `20e5b34`. Nothing in the code was changed.
Evidence screenshots (production, 1366 px wide, top of each page) are in
`docs/mizaan2/discovery/`.

## 1. Stack

| Part | Version / choice |
|---|---|
| Framework | Next.js 15.5.25 App Router, React 19.1, TypeScript 5.7 `strict` |
| Styling | Tailwind 4.1 + CSS custom properties (`app/globals.css`), shadcn/ui restyled |
| Data | Neon Postgres via Drizzle 0.38 (migrations `lib/db/migrations`, 0000–0015); Vercel KV / `snapshots` table as durable KV |
| Charts | lightweight-charts 4.2.3 (price), Recharts 2.15 (macro). **No Chart.js** — reuse these two (master prompt 6.6) |
| AI | Groq only (`lib/providers/groq*.ts`), scheduled jobs only, cached |
| Email | Resend over HTTP (`lib/newsletter.ts`, `lib/briefing.ts`, `lib/health-alert.ts`, `lib/contact.ts`) |
| Analytics | **None wired.** `.env.example` reserves `NEXT_PUBLIC_GA_ID` and `NEXT_PUBLIC_CLARITY_ID`, but no code reads them |
| Hosting | Vercel Hobby (one daily cron) + GitHub Actions for all intraday work |
| Tests | Vitest: 130 files / 740 tests. Playwright: `e2e/smoke.spec.ts` (9), `e2e/v3/` (28), visual workflow; Lighthouse CI on PRs |

## 2. Route map

Pages (56): `/` `/about` `/admin/{analysis,corrections,mix}` `/ai-disclosure`
`/ai-methodology` `/analysis` `/analysis/[slug]` `/author/shakil-javed`
`/brand-preview` `/briefing` `/briefing/[date]` `/briefing/evening`
`/briefing/outlook` `/calendar` `/contact` `/corrections` `/data`
`/data/{calendar,deals,earnings,economy,ipos}` `/data-sources` `/deals` `/design`
`/disclaimer` `/economy` `/economy/calendar` `/economy/indicator/[series]`
`/editorial-policy` `/editorial-standards` `/entity/[slug]` `/live/[slug]`
`/markets` `/markets/[exchange]` `/markets/{commodities,crypto,fx,gcc,rates,screener}`
`/methodology` `/my` `/news` `/news/[slug]` `/news/section/[section]`
`/newsletter` `/privacy` `/quote/[symbol]` `/recap/[slug]` `/region/[id]`
`/sections` `/sector/[id]` `/terms` `/videos`.

API and feeds (29): `/api/cron/{briefing,cluster,eod,health-alert,ingest,macro,newsletter,quotes}`
`/api/health` `/api/indexnow-key` `/api/market/{candles,quote,search,watchlist}`
`/api/newsletter/{confirm,unsubscribe}` `/api/og` `/api/og/markets`
`/api/wire/{by-tickers,search}` `/data/calendar.ics` `/feed.xml` `/feed/[section]`
`/feed/region/[id]` `/news-sitemap.xml` `/sitemap.xml` `/sitemaps/[name]`.

In production `/calendar`, `/markets/gcc`, `/markets/fx` (and the other v3
pages) return 404 because their flags are off.

Homepage blocks (live path, `globalV2` on): `components/home/HomeV2.tsx`
assembles `TickerTape` (sticky strip), `IndexBoard`, `BreakingBanner`,
`LiveTicker` (the "LIVE" wire), lead + Wall Street block
(`lib/news/wall-street.ts`), Biggest movers, Top stories
(`lib/news/top-stories.ts`), `MarketsNow` tabs, Mizaan Edge band, By region,
By sector, Deals, Sports, Calendar, Trending, newsletter. Selection logic is
in `lib/news/home-v2.ts` and `lib/news/mix.ts`.

## 3. Data jobs

| Job | Where it runs | Schedule | Provider(s) | Writes | On failure |
|---|---|---|---|---|---|
| ingest | Actions runner, `scripts/pipeline-loop.sh` | every 30 min (`PIPELINE_INTERVAL_MIN`), 5-h self-dispatching run + backup `41 */3 * * *` | RSS/Atom from `content/sources.yaml`, SEC EDGAR | `articles`, `sources` | 10-min limit; 3 failing cycles end the run |
| cluster (+rank, entities, AI briefs, headlines, Originals, analysis) | same loop | after each ingest | Groq | `clusters`, `cluster_articles`, `story_entities`, `originals`, `analyses` | 20-min limit; brief retry every 6 h |
| quotes | `/api/cron/quotes` via loop + `quotes.yml` (*/5) | 15 min in US session, hourly otherwise | Finnhub → FMP → Polygon → EODHD → Alpha Vantage; CoinGecko | `quotes`, KV | stale quotes stay with their as-of time |
| macro | `/api/cron/macro`, `macro.yml` (0 */6) | 6-hourly + once per loop run | FRED, Frankfurter (ECB), World Bank | `macro_series`, `macro_obs`, `fx_rates` | — |
| eod (+retention) | Vercel cron + `eod.yml` | 22:00 UTC | FMP/Finnhub | `candles_daily`, retention deletes | — |
| briefing | `briefing.yml` | 04:00 UTC Sun–Thu, Sat weekly | stored data | snapshots | — |
| newsletter | `newsletter.yml` | 03:37 UTC | Resend | — | — |
| health-alert | route | — | Resend | email | — |
| migrate | `migrate.yml` | push to main | — | schema | — |

A `candles_daily` table already exists, so a new `daily_closes` table (6.5)
would duplicate it. Proposal: backfill into `candles_daily` instead.

## 4. Content pipeline

- **Ingest:** `lib/curation/ingest.ts`, with these filters:
  - robots check `lib/curation/robots.ts`;
  - quality filters `quality.ts`;
  - English-only `language.ts`;
  - exclusions `exclusions.ts`;
  - section/topic rules `content/sections.yaml` via `section.ts`, `classify.ts`;
  - region `region.ts`.
- **Clustering:** `lib/curation/cluster.ts` (HashEmbedder, 48-h window, overlap boosts).
- **Importance score (0–100):** `lib/curation/rank.ts` `computeImportance`. Weights: sources 0.40, tier 0.20, market 0.25, primary 0.15, times recency.
- **Tickers and entities:** `content/tickers.yaml`, `lib/curation/pipeline.ts`, `lib/jobs/entities.ts`.
- **Homepage labels** (EARNINGS, BIG MOVER, DEAL, FISCAL POLICY): `lib/news/wall-street.ts` `wallStreetKind`, keyword rules.
- **AI text:** `lib/providers/groq.ts` (story brief, Original), `groq-headline.ts` (short headlines), `groq-analysis.ts` (Mizaan Edge). Prompts and post-checks live in those files.
  - Model list: `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `llama-3.3-70b-versatile`, `llama-3.1-8b-instant`, with `GROQ_MODEL` override.
- **Related stories, trending, region blocks:** `lib/news/home-v2.ts`, `section-fill.ts`, `read.ts`.

## 5. Images

- **Covers:** `components/news/CoverArt.tsx`. Either a Pexels photo (`lib/providers/pexels.ts`, credits stored, `photo_sets`) or generated section art.
- **Alt text:** every `<img>` is rendered with `alt=""`.
- **Share images:** `/api/og` (Satori; key number + mini chart with `seoV3`) and `/api/og/markets`.

## 6. Flags, tests, analytics, newsletter

- **Flags:** `lib/flags.ts`, 16 flags, build-time `NEXT_PUBLIC_FLAG_*`.
  - On in production: `deals`, `navV2`, `globalV2`.
  - Off in production: all ten v3 flags (no watchlist, region switcher, breadcrumbs or "How this was made" on the live pages).
  - Mizaan 2.0 adds its own flags alongside these.
- **Tests:** see §1. CI runs verify, e2e-smoke, e2e-v3 and Lighthouse budgets.
- **Analytics:** GA4 and Clarity IDs are reserved in `.env.example` but not used anywhere. Workstream 7.10 can wire GA4 (free) once the owner provides the ID and approves a consent banner.
- **Newsletter:** Resend, double opt-in (`/api/newsletter/confirm`).

## 7. Defects from the 10 Dec audit

Status: **C** = Confirmed, **P** = Partly reproduced, **N** = Not reproduced, **F** = Already fixed.

| # | Defect | Status | What production shows (10 Dec) | Where |
|---|---|---|---|---|
| 1 | Live wire rendered twice | C | LIVE strip lists 8 items twice in the DOM. The second copy is `aria-hidden`, so it is the marquee loop rather than a visible duplicate, but it doubles the DOM and confuses text readers | `components/news/LiveTicker.tsx` |
| 2 | Breaking Brent banner, no provider/time, contradicts story | C | "BREAKING Brent crude +6.5% on its latest move" with no source or time. "Oil Prices Decline for 5th Consecutive Day" is on the same page | `components/news/BreakingBanner.tsx`, `lib/news/breaking.ts` |
| 3 | Calendar block internal text | C | "…appear here once the data job has stored them." / "…need a licensed calendar Mizaan does not have yet." | HomeV2 calendar block |
| 4 | Low-materiality top stories | C | Top stories scored 45, 45, 25, 27, 22, all science, culture or sports | `lib/news/top-stories.ts` |
| 5 | Wrong labels | C | EARNINGS on "SEC Charges 26 Individuals…"; BIG MOVER on "Directions under Section 35A… Banking"; FISCAL POLICY on "Trump threatens to withdraw US troops"; "Canada's refusal to admit Russian athletes" in Sports | `lib/news/wall-street.ts` |
| 6 | Wrong tickers | C | NASA Mars rovers story tagged AMZN (impact "Medium" from AMZN −0.7%). Biggest movers ADBE and AMD linked to "SEC Charges 26…" | tickers in `lib/curation/pipeline.ts`; movers in `wall-street.ts` `storiesForMovers` |
| 7 | Spanish headline + duplicate ADGM | C | "ADGM presenta el 'Global Family Office Programme'" and "ADGM Unveils Global Family Office Programme…" both in Deals → PE | `language.ts` (Spanish title passed), clustering |
| 8 | Hero date no year; 00:00 AST "close" beside "Before the open" | C | "THURSDAY 10 DECEMBER"; "Finnhub · 10 Dec, 00:00 AST · close" next to "NYSE Before the open" | HomeV2 date line; quote stamp formatter |
| 9 | Stray backtick around ⌘K | N | The hint is a styled `<kbd>⌘K</kbd>`. A text extractor (markdown converter) renders `<kbd>` as backticks; browsers do not | — |
| 10 | Markets tabs empty/thin | P | All 7 tabs have data, but each shows 2 "Not available from Mizaan's current data sources" rows. GCC shows only "Gulf index levels need a licensed exchange feed, which Mizaan does not have yet" (internal wording) | `MarketsNow` |
| 11 | "Anthropic (ANT)" as US equity | N | ANT is Nasdaq-listed since 19 Nov 2026 (IPO 18 Nov; `content/editorial.ts`, `content/tickers.yaml`) and Finnhub returns a quote. Keep it. A listing check is still worth adding for future names | — |
| 12 | "Tuesday" for 9 Dec 2026 | C | Oil article: "fell for a fifth straight session on Tuesday". 9 Dec 2026 is a Wednesday | Groq brief prompt / post-check |
| 13 | Claims absent from source | C | Same article: "market participants noted", "Traders cited…" (source is one QNA line) | Groq brief post-check |
| 14 | Market reaction widget no provider/time, contradicts | C | "MARKET REACTION Brent crude $101.36 ▲ +6.48% DAILY" with no provider or time, on a "decline" story | article page |
| 15 | Quote chart "Loading…", no history | C | /quote/AAPL: chart area empty, "Volume —", "No daily price history is stored for Apple Inc. yet." | `candles_daily` empty for AAPL; quote page |
| 16 | Edge pieces teaser-only; wrong "Gulf impact" | P | Detail pages have a body (~300 words, below the 600–1,200 target). "Gulf impact" is on an all-US S-1 filings piece and an India gold-bond piece. New: the gold/oil piece lists an unrelated source ("terror attack in Pakistan") | `groq-analysis.ts`, `/analysis` |
| 17 | USD/QAR strip empty; QAR toggle | P | The header has a USD/QAR toggle, no rate value. QAR works on the index board after the page reloads (shows "QR 2,638.09"), but the ticker tape keeps "$" for Brent, WTI and Henry Hub | `TickerTape` |
| 18 | Trending = T-bill notices, papers | C | "Treasury Bills: Full Auction Result", "91-Day… T-Bill Auction Result: Cut-off", "Letter from Piero Cipollone…" | HomeV2 trending |
| 19 | UAE block one celebrity story | C | UAE story in Top stories: "'I saw myself in this kid' — Hollywood star Matt Damon" | region selection |
| 20 | Edge homepage block links only | C | Two title-only cards | HomeV2 Edge band |
| 21 | Garbled colour-blind toggle; unlabelled icons | N | Label and state render separately ("Colour-blind-safe colours" / "off"). ◎ ☀ ☾ have `aria-label` "System/Light/Dark theme" | — |
| 22 | Heatmap 9 of 11 sectors; rounding | C | Sectors shown: Technology, Financials, Health Care, Cons. Disc., Industrials, Energy, Comm. Services, Cons. Staples, Materials. No Utilities, no Real Estate. Rounding not yet checked | `/markets` heatmap |
| 23 | Related stories unrelated | C | Oil story "More in Markets": SEC charges, banking directions, "Clear Eyes, Full Hearts", jury verdict | article page |
| 24 | Hero image unrelated; no alt | C | Every article and card image has `alt=""`. Images are section-level Pexels picks | `CoverArt.tsx` |
| 25 | Quote pages lack fundamentals/peers/news | C | AAPL: key stats only, one "Related coverage" item | quote page |
| 26 | Screener trend dashes; 35 excluded | C | "Trend · 30d" is "—" on every row. "87 of 122 tracked instruments have a current price; the rest are not listed." | screener; `candles_daily` |
| 27 | Briefing index no body | C (worse) | /briefing: "No briefings are available yet." while `briefing.yml` runs green daily | `lib/briefing.ts` `recentBriefingDates` |
| 28 | Three newsletter prompts | P | Article pages show two (inline + footer). The homepage has a block + footer | — |
| 29 | Nav duplicated; mixed URL patterns | C | 6 `<nav>` elements, two labelled "Sections". Links mix `/news/section/*`, `/sector/*`, `/region/*` | `components/layout/*` |
| 30 | Exchange hours unsourced | C | Session table cites no exchange calendar; "Eid closures appear once each exchange announces them" | `/markets` |

### New defects found

| # | Defect | Evidence | Where |
|---|---|---|---|
| N1 | One slow feed stalls the news pull | 10 Dec 02:00 UTC run ended after 3 failing cycles. QNA feeds took 6–8 min (HTTP 499/502), and the ingest job hit its 10-min limit twice. The feed request and the robots.txt request have no time limit (other requests in the file have 15–20 s) | `lib/curation/ingest.ts` `fetchFeed`, `lib/curation/robots.ts` |
| N2 | AI quota exhausted daily | Since ~2 Dec Groq answers "model does not exist" for `llama-3.3-70b-versatile` and `llama-3.1-8b-instant`. Both gpt-oss models then reach their free daily token limit, and briefs, short headlines and analysis drafts wait ("Groq unavailable; 10 waiting") | `lib/providers/groq.ts` model list |
| N3 | Suspicious daily moves from FRED | Henry Hub +21.65%, Brent +6.48% "8 Dec". The change compares against the previous stored observation, which can be days older. Needs a check against the series | macro job / quote shape |
| N4 | Analysis cites unrelated sources | "Gold eases as Fed stance steadies" lists "Who is the group behind the terror attack in Pakistan…" | `groq-analysis.ts` source selection |
| N5 | Internal wording on GCC tab and quote page | "…which Mizaan does not have yet"; "It is filled from the end-of-day job once its data feed delivers it." | MarketsNow, quote page |
| N6 | Byline vs disclosure | AI briefs carry "Edited by Shakil Javed" while "How this was made" says "Not reviewed by an editor" | article byline |
| N7 | Postgres statement timeouts in the cluster job | `PostgresError: canceling statement due to statement timeout` (10 Dec 02:08 UTC) | cluster job query |

## 8. Conflicts with standing rules (owner decision needed)

1. **Paid services** (CLAUDE.md: named approval with monthly cost first):
   - payments (MyFatoorah, Stripe), Google sign-in, an ad network, an analytics product, a licensed GCC data vendor (QSE/Tadawul/ADX/DFM/Boursa).
   - a Groq paid tier, if the extra AI volume in 5.9, 5.10 and 8.2 is wanted (the free tier is already exhausted, see N2).
   - Adapters and placeholders can be built with flags off. Nothing gets signed up.
2. **LLM scope** (CLAUDE.md: Groq summaries in scheduled jobs only, never on page render):
   - "Ask Mizaan" (8.4) answers on request, so it breaks this rule.
   - It was also "deferred until a design and cost are approved" (30 Nov). It can be built as UI only, flag off.
3. **Frozen fetch logic and generation prompts** (repositioning guardrail): N1 and N2 change fetch and model configuration, and need a yes.
4. **Design system** (Phase 3 rule): Inter for UI and a new type scale (9.2) differ from the current Geist / Newsreader. Do it as the "Mizaan Pro" theme behind a flag, as 9.1 says.
5. **Branches:** CLAUDE.md names `feat/global-repositioning`; the master prompt names `mizaan2/<workstream-id>`. Following the master prompt.
6. **History table:** reuse `candles_daily` rather than add `daily_closes` (§3).
7. **5-year backfill:** Finnhub's free tier has no candles. FMP's free tier is about 250 calls a day, so 5 years for ~120 instruments takes several days of nightly batches within the free limits.
8. **Sharia screen (8.6):** the methodology must be published and approved before launch.

## 9. Summary (15 lines)

1. Stack: Next 15.5 / React 19 / TS strict / Tailwind 4 / Drizzle + Neon / Groq / Resend; Lightweight Charts + Recharts; no analytics tool.
2. 56 pages and 29 API/feed routes. Production runs the `globalV2` homepage; all ten v3 flags are off.
3. Jobs run in GitHub Actions (5-h self-restarting pipeline loop, quotes, macro, eod, briefing, newsletter). Vercel keeps one daily cron.
4. Of the 30 audit defects, 23 are confirmed, 4 partly reproduced and 3 not reproduced (#9 backtick, #11 ANT is a real Nasdaq listing, #21 labels exist).
5. Worst for credibility: the contradictory Brent "Breaking" banner (#2, #14), invented quotes and weekday in AI text (#12, #13), and wrong labels and tickers (#5, #6).
6. Homepage selection lets science, sports and culture into Top stories (#4) and T-bill notices into Trending (#18).
7. Market data: tabs work but carry "Not available" rows, the GCC tab has no index levels, and Brent and Henry Hub daily moves look wrong (N3).
8. Charts and 30-day trends are empty because `candles_daily` holds no history for most instruments (#15, #26).
9. The briefing archive is empty although the briefing job succeeds (#27).
10. Seven new defects, including a slow-feed stall in the news pull (N1) and the AI quota exhaustion from two retired Groq models (N2).
11. Images are section-level Pexels picks with no alt text (#24); there is no chart-image route yet.
12. The plan reuses the existing tables, flags and chart libraries; nothing is removed.
13. Owner decisions are needed on paid services, Ask Mizaan, the N1/N2 fixes and the Pro theme (§8).
14. Workstream 1 starts with the P1 items that need no owner decision, each behind its own flag.
15. Evidence screenshots are in `docs/mizaan2/discovery/`.
