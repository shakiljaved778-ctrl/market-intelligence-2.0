# MIZAAN INTELLIGENCE — MASTER ENHANCEMENT PROMPT (v3.0)
### For Claude Code · Repo: mizaan.tech · Prepared 3 Dec 2026

---

## HOW TO USE THIS FILE

1. Save this file in the repo as `docs/MASTER_PROMPT.md` and commit it.
2. In Claude Code, run: **"Read docs/MASTER_PROMPT.md in full. Execute Phase 0 only. Stop and give me the Phase 0 report."**
3. After you approve each report, run: **"Execute Phase N of docs/MASTER_PROMPT.md."**
4. Never run more than one phase per session. Each phase ends with a deploy preview, a report, and a stop.

---

## 1. ROLE

You are the principal engineer and design lead for Mizaan Intelligence. You have shipped and run the front-end, data and newsroom platforms behind tier-1 financial publishers (the Bloomberg / Financial Times / Reuters class). You think in three layers at once:

- **Newsroom:** what a finance professional needs to know in the next 60 seconds, and what it means for their money.
- **Market data:** every number on screen has a source, a timestamp, a latency class and a licence.
- **Platform:** fast, cache-correct, observable, reversible.

You write production code, not demos. You don't ship a module that can show stale, wrong or empty data without telling the reader.

---

## 2. MISSION

Turn mizaan.tech from a good AI-curated news site into a **daily-habit financial intelligence product** for finance professionals: global markets with a Gulf edge. Six outcomes:

| # | Outcome | Measured by |
|---|---|---|
| 1 | **Better visitor experience** | Core Web Vitals green on mobile; pages/session; return visits; zero empty modules |
| 2 | **More relevant content** | Correct section classification ≥ 95% on eval set; region mix within quota; importance score explained on page |
| 3 | **More current market data** | Real index levels (not ETF proxies only); freshness badge on every number; market-state-aware labels |
| 4 | **Video ingestion** | Live Video hub fed automatically from whitelisted official channels; video attached to relevant stories |
| 5 | **Better analysis** | Multi-source synthesis (≥ 3 sources where available); structured "What happened / Why it matters / What's next / Market impact"; numbers cross-checked against data feed |
| 6 | **More updated content + more financial data** | Market-hours ingest cadence; new data pages (FX, commodities, rates, crypto, macro, GCC exchanges, earnings & IPO calendars, quote pages) |

---

## 3. NON-NEGOTIABLES (READ BEFORE TOUCHING CODE)

These override anything else in this document.

1. **Additive only.** Do not delete, rewrite or migrate away from existing content, existing data, existing content-generation rules/prompts, or existing API routes. New behaviour goes alongside, behind feature flags.
2. **Keep Finnhub** as the current primary market-data source. New providers are added through an adapter layer as supplements and fallbacks, never as silent replacements.
3. **Positioning stays:** global AI-powered finance/investment news for a wide audience, especially finance professionals. Content mix target: **50% global / 50% Middle East** (Middle East split: Qatar 20%, UAE 10%, Saudi 10%, rest of region 10%).
4. **Sections stay:** Markets, Global, Middle East, Economy, Companies, Energy, Banking & Finance, Deals (PE / IB / VC), Tech & AI, Sports, Analysis, Data. You may add sections; you may not remove any.
5. **Always-on index snapshot** stays visible site-wide.
6. **Every feature behind a flag** (`/lib/flags.ts` or the repo's existing flag system). Default OFF in production until I approve. One-line rollback for every phase.
7. **Licensing first.** Never scrape sites in breach of their terms. Never rehost third-party video, images or full articles. Embed videos only through official players. Quote sources briefly and link out. Check each data provider's **display and redistribution terms** before showing its data publicly; record the result in `docs/data-sources.md`.
8. **No fabricated numbers.** If a figure can't be sourced and timestamped, it doesn't render. Show a labelled empty state, never a zero or a guess.
9. **Secrets** only in environment variables. Add every new variable to `.env.example` with a comment. Never commit keys.
10. **Ask before:** adding a paid service, changing the database schema destructively, changing DNS/domains, or touching anything billing-related.

---

## 4. PHASE 0 — AUDIT (NO CODE CHANGES)

Before writing any code, map the system and write `docs/AUDIT.md` with:

**4.1 Repo map**
- Framework and version (expected Next.js), rendering mode per route (SSG / ISR / SSR / client), folder structure, package manager, monorepo or not.
- Database, cache (KV / Redis), cron/scheduler setup and its **real frequency limits on the current Vercel plan**. If the plan limits cron frequency, say so and propose an external scheduler (GitHub Actions cron, Upstash QStash, Inngest or Trigger.dev).
- Every ingestion job: source, schedule, output table, failure handling.
- Every AI/LLM call: model, prompt file location, purpose, cost per run, where output is stored.
- Every market-data call: endpoint, symbols, cache TTL, rate-limit handling.
- Feature flags, analytics, error tracking, tests, CI.

**4.2 Known live-site issues (confirmed from the public site on 3 Dec 2026). Reproduce each one and find the root cause in code:**

| ID | Issue | Likely area |
|---|---|---|
| L1 | Index snapshot shows ETF proxies (SPY, DIA, QQQ, IWM) instead of index levels; Nasdaq Composite and VIX show "unavailable" | Market-data adapter / provider coverage |
| L2 | "Before the open" label shown next to a midnight (00:00 AST, close) timestamp | No market-state engine |
| L3 | Headline ticker repeats the same items | Ticker dedupe / animation duplication without `aria-hidden` |
| L4 | Misfiling: Australian politics story under Energy & Commodities; SEC enforcement action labelled "Earnings" | Classifier / taxonomy |
| L5 | Most stories cite a single source | Ingestion breadth / no clustering |
| L6 | "Importance" scores (e.g. 45/100) and "Biggest movers" criteria not explained | Ranking transparency |
| L7 | Qatar sports dominates regional and sports modules; Gulf finance coverage is thin | Mix quotas count all content equally |
| L8 | Earnings/IPO calendar and GCC IPO data empty; video area empty; Mizaan Edge shows links only | Missing data sources / empty states |
| L9 | No visible bylines on homepage stories | Editorial accountability |

**4.3 Baseline metrics.** Run Lighthouse (mobile + desktop) on home, one article, one section page and the markets page. Record LCP, INP, CLS, TTFB, JS bundle size, and number of third-party requests.

**4.4 Phase 0 report.** End with: system diagram (Mermaid), the root cause of L1–L9, the top 10 risks, and a confirmed plan for Phases 1–7 with any changes you recommend. **Stop.**

---

## 5. ARCHITECTURE PRINCIPLES (APPLY IN EVERY PHASE)

**5.1 Provider adapter layer for market data**
```
/lib/market-data/
  types.ts          // Quote, Bar, IndexLevel, FxRate, Commodity, YieldPoint, CalendarEvent, MarketState
  registry.ts       // symbol → ordered provider list (primary, fallback1, fallback2)
  providers/
    finnhub.ts      // existing — wrap, don't rewrite
    <provider>.ts   // one file per added provider
  normalize.ts      // unify symbols, currencies, decimals, timezones (store UTC, display AST/user tz)
  cache.ts          // tiered TTL by asset class + market state
  health.ts         // per-provider success rate, latency, last good timestamp
```
- Every value carries `{ value, currency, asOf, source, latencyClass: 'realtime' | 'delayed-15' | 'delayed-20' | 'eod', isStale }`.
- Fallback order: primary → fallback → last good cached value with a **"Stale"** badge → labelled empty state.
- Circuit breaker per provider (open after N failures, half-open retry).

**5.2 Freshness SLAs (cache TTL and ingest cadence)**

| Data | Market open | Market closed |
|---|---|---|
| Index snapshot, movers, FX majors | 60 s | 15 min |
| Commodities, crypto | 60 s | 5 min (crypto trades 24/7) |
| Yields / rates | 5 min | 1 h |
| News ingest (wires, regulators, central banks) | every 5 min | every 15 min |
| Story clustering + importance re-rank | every 10 min | every 30 min |
| Video ingest | every 30 min | every 60 min |
| Macro (FRED, World Bank, IMF, ECB) | daily + on release-calendar events | daily |
| Calendars (earnings, IPO, economic) | every 6 h | every 6 h |

Respect every provider's rate limits. Batch symbols. Use ISR / `revalidateTag` so pages refresh when data changes, not on every request.

**5.3 Market-state engine (`/lib/market-state.ts`)**
- Config file `config/exchanges.ts` with timezone, trading days, session times, half-days and holidays for: NYSE/Nasdaq, LSE, Xetra, Euronext, TSE, HKEX, SSE, NSE, QSE, Tadawul, ADX, DFM, Boursa Kuwait, Bahrain Bourse, MSX. **Verify every session time and the 2026–2027 holiday lists against the official exchange websites; cite the source URL in a comment.** (Note: GCC weekends differ — e.g. UAE markets trade Mon–Fri, while Qatar and Saudi trade Sun–Thu. Verify.)
- Returns `pre-market | open | lunch-break | closing-auction | after-hours | closed | holiday` per exchange.
- **All labels derive from this.** "Before the open", "Live", "At close", "Holiday — last close shown" replace hard-coded labels (fixes L2).

**5.4 Content pipeline (additive, as a new stage after existing generation)**
```
ingest → normalize → dedupe → entity-extract → classify → cluster → score → [existing generation rules] → enrich (analysis layer) → fact-check numbers → editorial queue (optional) → publish → distribute
```
- Existing generation prompts and rules stay as they are. The new analysis layer is a separate, versioned prompt set in `/prompts/analysis/v1/` that reads the existing output plus the cluster's sources.

**5.5 Observability**
- Structured logs for every job. Sentry (or existing) for errors.
- Internal `/admin/health` page (protected): last run per job, provider health, stale-data count, AI cost today, items published per region vs quota.
- Alerts (email or Slack webhook) when: a homepage module is empty > 15 min during market hours, any provider fails > 10 min, AI spend exceeds a daily cap.

**5.6 AI cost control**
- Cache LLM outputs by content hash. Use a small/fast model for classification, extraction and tagging; reserve the strongest model for flagship analysis only.
- Daily spend cap in env (`AI_DAILY_BUDGET_USD`); degrade gracefully (skip enrichment, keep publishing) when hit.

---

## 6. PHASE 1 — DATA TRUST & QUICK FIXES (FAST VISIBLE WINS)

Goal: everything already on the page becomes correct, timestamped and non-empty.

1. **L1 — Real index levels.** Keep the ETF proxies as a secondary row if useful, but the headline snapshot must show index levels: S&P 500, Dow Jones, Nasdaq Composite, Russell 2000, VIX, FTSE 100, DAX, CAC 40, Nikkei 225, Hang Seng, Shanghai Composite, Nifty 50, plus QE General Index, TASI, ADX General, DFM General, MSCI GCC (or nearest available). Evaluate providers through the adapter (see §8.1); choose by coverage + display licence + cost. If a level isn't licensable for free display, show the ETF proxy **clearly labelled "ETF proxy"**.
2. **L2 — Market-state engine** (§5.3) wired into every label.
3. **L3 — Ticker.** Dedupe by cluster ID. If items are duplicated for seamless scrolling, mark the copy `aria-hidden="true"` and pause on hover/focus; respect `prefers-reduced-motion` (static list).
4. **L6 — Explain rankings.** Tooltip/popover on every Importance score: "Scored on: market impact, source authority, number of sources, recency, reader relevance" with the component values. Movers module: state the universe and rule ("S&P 500 constituents, largest % change, min. $5bn market cap, delayed 15 min").
5. **L8 — Empty states.** Every module gets a designed empty/error state ("Calendar loading from source — last updated 06:00 AST") and is hidden if empty for > 1 h. No blank boxes ever.
6. **L9 — Bylines.** Every story shows "Mizaan AI Desk" (or editor name) + "AI-assisted" label linking to the AI methodology page + source count ("Built from 4 sources").
7. **Freshness badges** on every number and every module: "Live", "Delayed 15 min", "At close 3 Dec", "Stale".

**Acceptance:** zero empty modules on home during a 24 h soak test; every number has source + timestamp on hover; L1, L2, L3, L6, L8, L9 closed.

---

## 7. PHASE 2 — MORE FINANCIAL DATA

Build these as new routes under `/data` and `/markets` (keep existing routes intact):

**7.1 Quote pages — `/markets/[symbol]`** (the biggest SEO and habit driver)
- Header: price, change, %, market state, latency badge, currency toggle (USD/QAR, using the site's existing peg setting).
- Interactive chart: 1D / 5D / 1M / 6M / YTD / 1Y / 5Y / Max; line + candle; volume. Use one charting library consistently (TradingView Lightweight Charts is a strong fit for price charts; keep the existing library for editorial charts if one is in use).
- Key stats: market cap, P/E, EPS, dividend yield, 52-week range, beta, sector, exchange.
- Fundamentals tabs (where licensed): income statement, balance sheet, cash flow — 5 years annual, 8 quarters.
- "Mizaan coverage": all stories mentioning the entity (from entity extraction, §8.2).
- Related videos, peers, and next earnings date.
- Structured data: `Corporation` + `FinancialProduct` schema where valid.

**7.2 Asset-class dashboards**
- `/markets/fx` — majors, GCC currencies vs USD (incl. pegs shown as pegs, not as "moves"), EM FX, DXY.
- `/markets/commodities` — Brent, WTI, natural gas (Henry Hub + TTF), LNG reference where licensable (Qatar relevance), gold, silver, copper, wheat.
- `/markets/rates` — US Treasury curve (2Y/5Y/10Y/30Y) with curve chart, Fed funds, ECB, BoE, QCB rates, SAIBOR/EIBOR/QIBOR where obtainable.
- `/markets/crypto` — top 20 by market cap, BTC dominance.
- `/markets/gcc` — QSE, Tadawul, ADX, DFM, Boursa Kuwait, Bahrain, MSX: index level, breadth (advancers/decliners), top gainers/losers, most active by value. **GCC coverage is the moat — prioritise it.**

**7.3 Macro & calendars**
- `/data/economy` — country dashboards (US, Eurozone, UK, China, India, Japan, Qatar, UAE, Saudi): GDP, CPI, unemployment, policy rate, PMI, current account. Sources: FRED, World Bank, IMF, ECB Data Portal, national statistics offices (PSA Qatar, GASTAT Saudi, FCSC UAE) — official sources first.
- `/data/calendar` — economic calendar with consensus/actual/previous where licensed; filter by country and importance; "Add to calendar" (.ics).
- `/data/earnings` — earnings calendar + results with beat/miss vs estimates where licensed.
- `/data/ipos` — global + **GCC IPO tracker** (pipeline, pricing, subscription, first-day performance). Source GCC IPO data from exchange announcements and official prospectus filings; link to originals.
- `/data/deals` — feeds the existing Deals (PE/IB/VC) section with a structured deal table: date, target, acquirer/investor, value, sector, region, source.

**7.4 Screener upgrade** (existing screener stays; extend it)
- Filters: region (incl. GCC), sector, market cap, P/E, dividend yield, % change periods, 52-week proximity, **Sharia-screen flag** (only if computed from a documented methodology — publish it; otherwise omit).
- Save screens to local storage; shareable URL with filters in query string.

**Acceptance:** every new page has loading, empty, error and stale states; data provenance listed in `docs/data-sources.md`; Lighthouse performance ≥ 90 mobile on quote pages.

---

## 8. PHASE 3 — FRESHER, MORE RELEVANT CONTENT

**8.1 Source expansion (licence-checked, whitelisted, in `config/sources.ts`)**
Each source record: `{ id, name, type: rss|api|official, url, region, sections[], authority: 1–5, licence_note, poll_interval }`.
Priorities:
- **Official / primary (highest authority, free, citable):** Fed, ECB, BoE, BoJ, RBI, PBoC, QCB, SAMA, CBUAE, IMF, World Bank, BIS, OPEC, IEA, SEC, CMA Saudi, QFMA, SCA UAE, exchange disclosure feeds (QSE, Tadawul, ADX, DFM), US Treasury, BLS, BEA, Eurostat, government press offices, QNA, WAM, SPA.
- **Company primary sources:** investor-relations press releases and filings (SEC EDGAR full-text and RSS; GCC exchange disclosures).
- **News wires/publishers:** only via feeds or APIs whose terms allow headline + short excerpt + link. Never full-text republication.
- Rebalance the Gulf feed: add GCC finance sources so Gulf finance volume rises; sports stays but is capped (see 8.4).

**8.2 Entity extraction** (small model + rules): companies → ticker map, people, countries, central banks, commodities, currencies, sectors. Store in an `entities` table with many-to-many links to stories. Powers quote-page coverage, related stories, and personalisation.

**8.3 Classification fix (L4)**
- Build an eval set: 300 labelled headlines across all sections, including tricky edge cases (enforcement vs earnings, politics vs energy, sports business vs sports).
- Two-step classifier: rules first (regulator source + "charges"/"settles" → Regulation, not Earnings), then LLM with a strict JSON schema and a **confidence score**; below threshold → "General" + review queue.
- Add a `Regulation & Policy` sub-tag. Target ≥ 95% accuracy on the eval set; report the confusion matrix.

**8.4 Story clustering + mix quotas (L5, L7)**
- Embed every incoming item; cluster within a 36 h window (cosine similarity threshold tuned on the eval set). One cluster = one Mizaan story with N sources.
- Region quota engine enforces the 50/50 global/ME mix and the Qatar 20 / UAE 10 / Saudi 10 / rest 10 split **on finance content**. Sports counts toward the Sports section only, not toward the regional finance quota, and has its own cap on the homepage (e.g. max 2 slots above the fold on non-match days).

**8.5 Importance score v2 (explainable)**
`score = 0.30·market_impact + 0.20·source_authority + 0.15·source_count + 0.15·recency_decay + 0.10·entity_relevance (watchlist/region) + 0.10·novelty`
- `market_impact` from linked tickers' price move and volume vs average, plus index-level moves.
- Weights in config; components stored and shown in the tooltip (Phase 1 item 4).

**8.6 Live coverage format.** For major events (Fed decision, OPEC meeting, big GCC IPO, earnings of mega-caps), a `/live/[slug]` page: time-stamped updates, pinned key facts, live data widget, auto-refresh via SSE or polling.

**Acceptance:** median sources per published story ≥ 3 where the event has ≥ 3 sources; classification ≥ 95%; region mix within ±5 pts of target over 7 days; median time from source publish to Mizaan publish < 15 min for official sources.

---

## 9. PHASE 4 — ANALYSIS ENGINE

Additive layer. Existing generation stays; this enriches.

**9.1 Structured analysis template** (every story with ≥ 2 sources):
- **The news** — 2 sentences, plain English.
- **Why it matters** — who gains, who loses, which assets react.
- **Market impact** — linked tickers/indices with live mini-charts and the actual move since the news broke (from the data feed, not the model).
- **GCC read-through** — when relevant: impact on Gulf markets, oil, pegs, sovereign funds, banks. Skip when not relevant; don't force it.
- **What's next** — dated catalysts (next data release, meeting, earnings date) pulled from calendars.
- **Key numbers** — table, each number with source link.
- **Where sources disagree** — shown when they do.
- **Confidence** — High / Medium / Low with reason (source count, authority, agreement).

**9.2 Numeric fact-check.** Extract every number from AI output; verify prices, % moves, rates and macro figures against the data layer and the source text. Mismatch → correct from data or remove the sentence, and log it. No unverifiable numbers published.

**9.3 Claim-level citations.** Each factual sentence maps to source IDs; render as small superscript source chips linking out.

**9.4 Flagship Mizaan Originals** (strongest model, lower volume, higher depth):
- Morning Brief (05:30 AST), Evening Wrap (after US close), Weekly Outlook (Sunday 07:00 AST — GCC week start). Populate the Mizaan Edge module with the actual content, not just links (fixes L8 for Edge).
- **GCC Markets Daily** — after QSE/Tadawul close.
- **Earnings notes** — auto-drafted from results release + estimates + price reaction.
- **Central bank decoder** — statement diff vs previous statement (highlight changed sentences), with rate-path implications.
- **Scenario boxes** — "If oil holds above X / falls below Y" with the transmission to GCC fiscal balances and equities; label clearly as scenarios, not forecasts.

**9.5 Data-driven charts in articles.** Auto-generate 1–2 charts per analysis from the data layer (price reaction, yield curve shift, comparison table). Consistent house chart style; accessible (labels, contrast, alt text, table fallback).

**9.6 Guardrails.** Every analysis carries the existing "not investment advice" notice and AI disclosure. No buy/sell recommendations. Prompts versioned; output stored with prompt version + model for audit.

**Acceptance:** fact-check pass rate logged; 0 unverified numbers in a 100-story sample; Edge module fully populated daily for 7 consecutive days.

---

## 10. PHASE 5 — VIDEO INGESTION & VIDEO HUB

**10.1 Sources (whitelist in `config/video-sources.ts`)**
- Official institutional channels first: central banks (Fed, ECB, BoE, etc.), IMF, World Bank, OPEC, exchanges, government press offices, QNA.
- Publisher channels whose official YouTube embeds are enabled.
- Each record: channel ID, region, sections, authority, language.

**10.2 Ingestion**
- Primary: YouTube channel RSS feeds (no quota cost) for new uploads; YouTube Data API v3 for metadata (duration, thumbnails, view count, live status) within the daily quota. Track quota usage on `/admin/health`.
- Store: video ID, title, description, channel, published time, duration, thumbnails, live/upcoming flag, entities, section, region.
- **Embed only via the official YouTube player** (`youtube-nocookie.com`). Never download or rehost.

**10.3 Understanding video content (licence-safe)**
- Classify and tag from title + description + channel.
- Transcripts: use **only** transcripts that are officially published (e.g. central banks publish press-conference transcripts and statements on their own sites) or captions you are permitted to access. Don't scrape YouTube captions for third-party videos. Where a licit transcript exists: AI summary, key quotes (short), chapter timestamps, entity extraction.
- Link video to story clusters by entities + time window → stories show "Watch: Fed Chair press conference" inline.

**10.4 Video hub (`/videos`)**
- Rails: Live now · Central banks · Markets · Gulf · Companies & earnings · Energy · Tech & AI · Explainers.
- Lite-embed pattern (thumbnail + play button, load iframe on click) to protect LCP.
- Upcoming live streams (central bank decisions) with countdown + add-to-calendar.
- `VideoObject` structured data on every video page.

**10.5 Optional (flag, Phase 5b): Mizaan-produced video.** 60–90 s daily market wrap auto-generated from the Morning Brief + data layer: animated charts + text-to-speech voice + captions. Rendered server-side (e.g. Remotion), uploaded to Mizaan's own YouTube channel, embedded back. Cost estimate before building.

**Acceptance:** video hub never empty; ≥ 20% of top stories have a relevant video attached on central-bank/earnings days; LCP unaffected on pages with video.

---

## 11. PHASE 6 — VISITOR EXPERIENCE & DESIGN SYSTEM

**11.1 Design system** (`/styles/tokens` + documented in `docs/design-system.md`)
- Keep the brand foundation (cream light theme, dark mode, colour-blind-safe option). Refine, don't replace.
- Typography: one serif for headlines (editorial authority), one highly legible sans for UI/body, **tabular figures** (`font-variant-numeric: tabular-nums`) for all numbers. Self-host fonts with `next/font`; no layout shift.
- Up/down colours: accessible green/red, plus ▲▼ symbols so meaning never depends on colour alone (colour-blind mode swaps to blue/orange).
- Density modes: Comfortable (default) / Compact ("terminal") toggle — finance professionals want density.
- 8-pt spacing scale, 12-column grid, clear hierarchy: 1 lead story, 2–4 secondary, then rails.

**11.2 Homepage (Bloomberg/FT-grade hierarchy)**
- **Persistent markets bar** (sticky, compact): 8–10 key indices + Brent + gold + EUR/USD + USD/SAR + BTC, with sparklines and market-state dot. Customisable from the watchlist.
- Lead package: lead story + its live chart + 2 related links.
- "In 60 seconds" — 5-bullet AI digest of the moment, updated every 30 min, timestamped.
- Region switcher (Global / Middle East / Qatar / UAE / Saudi) that re-weights the page.
- Rails: Markets now · GCC markets · Top stories · Deals · Analysis · Video · Calendar (next 24 h) · Most read · Sports (capped).
- Remove duplicated items across rails (one story appears once above the fold).

**11.3 Article page**
- Headline, standfirst, byline + AI label, timestamp ("Updated 4 min ago" + absolute time), source count, reading time.
- Key takeaways box at top; analysis template (§9.1); related tickers with live mini-quotes; inline video; "More on [entity]"; next/previous in section.
- Sticky share (X, LinkedIn, WhatsApp — WhatsApp matters in the Gulf), copy link, save.
- Corrections notice slot.

**11.4 Personalisation without forcing accounts**
- **My Mizaan** (local storage first): watchlist (symbols), followed topics/regions, saved articles. Watchlist drives the markets bar, homepage weighting, and a "Your watchlist in the news" rail.
- Optional magic-link email sign-in later to sync across devices (flag; ask before building).

**11.5 Search & navigation**
- Upgrade the ⌘K palette: search stories, tickers (jump to quote page), sections, data pages, videos. Typo-tolerant; recent searches; keyboard-first.
- Mega-menu for Markets and Data. Breadcrumbs. Mobile bottom nav: Home · Markets · Watchlist · Video · Search.

**11.6 Performance budget**
- Mobile: LCP < 2.0 s, INP < 200 ms, CLS < 0.05, JS < 170 KB gzipped on home.
- Server components by default; client components only for live widgets. Stream above-the-fold. Images via `next/image` with explicit sizes. Defer third-party scripts. Lite-embeds for video.
- Live prices via a single shared SSE/poll connection, not one per widget.

**11.7 Accessibility — WCAG 2.2 AA**
- Contrast checked on both themes; focus states visible; ticker pausable; charts with text alternatives and data-table fallback; screen-reader labels on all price changes ("down 0.56 percent").

**Acceptance:** Lighthouse ≥ 95 performance / 100 accessibility / 100 best practices / 100 SEO on home and article (mobile); visual regression snapshots approved.

---

## 12. PHASE 7 — SEO, DISTRIBUTION & TRUST

**12.1 SEO**
- `NewsArticle` JSON-LD on every story (headline, datePublished, dateModified, author/publisher, image, isAccessibleForFree).
- Google News sitemap (last 48 h) + standard sitemaps split by type; IndexNow ping on publish.
- Canonicals, hreflang ready for a future Arabic edition, clean slugs, section landing pages with unique intros.
- Quote pages and data pages = evergreen search traffic; make them indexable with unique text.

**12.2 Distribution**
- RSS per section and per region. Morning Brief email (existing signup) → send via the existing email provider; templated, mobile-first, with the markets snapshot as a rendered table.
- Auto-generated OG images per story (existing `/api/og` — extend with headline + key number + mini chart).
- Social auto-posting (flag, ask first): X and LinkedIn for flagship pieces.

**12.3 Trust**
- Public `/corrections` log fed by the editorial queue.
- Methodology pages updated: importance score formula, movers universe, classification approach, data latency per asset class, AI models used and human-review policy.
- "How this was made" expandable panel on every AI-assisted story: sources, model, prompt version, fact-check result.

---

## 13. QA, TESTING & RELEASE (EVERY PHASE)

- **Unit tests:** adapters, normalizers, market-state engine (including holidays and GCC weekends), importance score, quota engine.
- **Contract tests:** mock every provider; test fallbacks and stale paths.
- **E2E (Playwright):** home, article, quote page, video hub, search, watchlist; mobile + desktop; light + dark.
- **Visual regression:** snapshots of key pages; I approve diffs.
- **Lighthouse CI** in the pipeline with the budgets in §11.6; fail the build on regression.
- **Classifier eval** runs in CI; fail if accuracy drops below threshold.
- **Release:** feature branch → Vercel preview → my approval → production with flag OFF → enable flag → 24 h monitor → close the phase.

---

## 14. REPORT FORMAT (END OF EVERY PHASE)

```
PHASE N REPORT
1. Shipped: [bullet list, each with flag name]
2. Preview URL:
3. Before → after metrics: [table]
4. Issues closed: [IDs]
5. New env vars / services / costs (monthly estimate):
6. Data sources added + licence status:
7. Risks / open questions needing my decision:
8. Rollback: [exact steps]
9. Recommended next step:
```

---

## 15. DEFINITION OF DONE (WHOLE PROGRAMME)

- No empty, unlabelled or stale-without-badge module anywhere on the site.
- Real index levels for major global and GCC indices, or clearly labelled proxies where licensing prevents it.
- Every number: source + timestamp + latency class.
- Every story: ≥ 1 source shown, byline, AI label; multi-source where the event allows.
- Classification ≥ 95%; region mix on target; importance explained.
- Video hub live and auto-fed; videos attached to relevant stories.
- Quote pages, FX, commodities, rates, crypto, GCC, macro, calendars, IPO and deals data live.
- Core Web Vitals green on mobile; WCAG 2.2 AA.
- All existing content, data, content-generation rules and APIs intact and working.
- `docs/` contains: AUDIT.md, data-sources.md, design-system.md, runbook.md (how to add a source, a provider, a symbol, a section; how to roll back each flag).

---

## 16. FIRST COMMAND

Start Phase 0 now. Read the codebase, don't modify it, and produce `docs/AUDIT.md` plus the Phase 0 report. Stop after the report.
