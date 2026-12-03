# Mizaan — v3.0 Audit (Phase 0)

_Written 3 Dec 2026 for the Master Enhancement Prompt v3.0 (`docs/MASTER_PROMPT.md`)._
_No code was changed for this audit. Live checks were made against
www.mizaan.tech around 18:00 UTC on 3 Dec 2026. The earlier audit (1 Nov 2026)
is kept unchanged at the end of this file._

---

## 1. Repo map (§4.1)

### 1.1 Framework and structure

| Item | Value |
|---|---|
| Framework | Next.js **15.5.25**, App Router, React 19.1, TypeScript 5 `strict` |
| Package manager | pnpm. A single Next.js app, not a monorepo |
| Folders | `app/` routes · `components/` · `lib/` (providers, market, curation, news, jobs, db, cache, format) · `content/` (sources, sections, topics, nav, tickers, exclusions) · `config/` (content mix, Wall Street rules) · `scripts/` (jobs, QA) · `fixtures/` (demo mode only) · `drizzle/` migrations · `e2e/` · `docs/` |
| Hosting | Vercel (Hobby). One Vercel cron |
| Charts | `lightweight-charts` 4.2.3 (prices), `recharts` 2.15 (macro) |

**How each route is rendered (from `next build`)**
- **Server-rendered on each request (ƒ):** almost every route, including `/`, `/news/[slug]`, `/news/section/[id]`, `/markets`, `/quote/[symbol]`, `/economy/*`, `/region/[id]`, `/sector/[id]`, `/deals`, `/videos`, `/analysis`, `/briefing/*`, `/admin/*` and `/api/*`.
- **Static at build time (SSG):** `/markets/[exchange]` (qse, tadawul, adx, dfm), the icon and robots.
- **ISR:** none. No `revalidateTag` is used.
- Pages read only from Postgres and KV; they never call a vendor. Client components are used only for interactive widgets (tickers, charts, tabs, ⌘K).
- **JavaScript size:** shared First Load JS is 115 kB; the home page is 128 kB.

### 1.2 Data stores and scheduling

**Database:** Neon Postgres through Drizzle. The tables are:

| Group | Tables |
|---|---|
| News | `sources`, `articles` (no body column, by design), `clusters` (+ `short_title`, `short_title_for`), `cluster_articles`, `recaps` |
| Market data | `instruments`, `quotes`, `candles_daily`, `fundamentals`, `fx_rates`, `macro_series`, `macro_obs`, `calendar_events` (exists but is not read for the homepage calendar) |
| Media | `videos`, `video_playlists`, `photo_sets` |
| AI | `originals`, `analyses` |
| Operations | `job_runs` |

**Cache:** `lib/cache/store.ts` uses Vercel KV / Upstash when it is configured and falls back to an in-memory store for each instance. Production appears to have no KV configured, so every serverless instance has its own cache. This matters for the calendars (see L8).

**Vercel's cron limit:** the Hobby plan allows **one cron a day**. `vercel.json` has exactly one: `/api/cron/eod` at `0 22 * * *`.

**External scheduler (already in place):** GitHub Actions. The repo is public, so runner minutes are free.
- `pipeline.yml` runs `scripts/pipeline-loop.sh` for about 5 hours and then starts its own next run (`workflow_dispatch`). The backup restart is `41 */3 * * *`.
- In each loop:
  - ingest, then cluster/rank/AI, every `PIPELINE_INTERVAL_MIN` (30 min);
  - `/api/cron/quotes` every 15 min during the US session and hourly otherwise;
  - `/api/cron/macro` once per run.
- It stops on HTTP 402, ends after 3 failing cycles, and only restarts itself after a run of at least 30 minutes. The kill switch is `PIPELINE_ENABLED=false`.
- The other workflows:
  - `quotes.yml` (*/5; GitHub skips many of these starts);
  - `macro.yml` (0 */6) and `eod.yml` (0 22);
  - `briefing.yml` (04:00 UTC, Sunday–Thursday plus Saturday);
  - `newsletter.yml` (03:37 UTC);
  - `keepalive.yml` (monthly);
  - manual or on-push only: `ci`, `cluster`, `ingest`, `quotes-session`, `migrate`, `lighthouse`, `probe-sources`, `qa-analysis`, `qa-headlines`.
- **Upstash QStash, Inngest or Trigger.dev are not needed for v3.** The GitHub Actions loop already reaches 15-minute quotes and 30-minute ingest. Section 5.2 asks for 60-second quotes and 5-minute ingest. Those are possible inside the loop (it is a single long process), but they are limited by vendor rate limits, not by the scheduler (see risk R3).

### 1.3 Ingestion jobs

| Job | Source | Schedule | Writes to | Failure handling |
|---|---|---|---|---|
| ingest (`lib/jobs/ingest`) | 57 active of 68 in `content/sources.yaml` (54 RSS, 3 API: EDGAR, FRED and others). Robots.txt is checked in the fetcher. Filters: English-only, exclusions, PR Newswire headline-only | every 30 min (pipeline) | `articles`, `sources` | per-source try/catch; counts logged per source (`notEnglish`, `excluded`, …); `job_runs` row |
| cluster (`lib/jobs/cluster`) | `articles` (48 h window), HashEmbedder + overlap boosts | every 30 min | `clusters`, `cluster_articles`, topics, sections, entities | `job_runs`; AI steps degrade independently |
| quotes (`/api/cron/quotes`) | Finnhub (primary), other providers by registry | 15 min in the US session, hourly otherwise | `quotes`, KV | per-symbol errors skipped; a rotation means every ticker refreshes |
| macro (`/api/cron/macro`) | FRED, World Bank, Frankfurter | once per pipeline run + every 6 h | `macro_series`, `macro_obs`, `fx_rates` | `job_runs` |
| eod (`/api/cron/eod`) | candles + 90-day retention | 22:00 UTC daily (Vercel + Actions) | `candles_daily`; deletes old `articles` and intraday candles | `job_runs` |
| briefing / newsletter | stored clusters + quotes | daily | `recaps`, email via Resend | `job_runs`; health-alert email when data is stale |
| videos | YouTube Data API + oEmbed (allow-list `content/videos.yaml`) | in the pipeline | `videos`, `video_playlists` | skipped when the key is absent |

Source mix by region: GLOBAL 34, US 15, QA 3, EU 2, UK 2, BH 1. By tier: primary 24, outlet 20, wire 8, regulator 5.

### 1.4 AI calls

All AI calls use Groq's free tier, so **the cost is $0**. The limits are Groq's daily token caps per model. Models are tried in this order:
1. `openai/gpt-oss-120b` (it often reaches its daily cap)
2. `openai/gpt-oss-20b`
3. `llama-3.3-70b-versatile` (HTTP 404 for this account)
4. `llama-3.1-8b-instant`

Calls are spaced at least 20 seconds apart.

| Purpose | Prompt file | Volume | Stored in |
|---|---|---|---|
| Story brief (AI summary) | `lib/providers/groq.ts` (`SYSTEM`) | ≤ 15 per run (`BRIEF_CALLS_PER_RUN`); a failed story is retried after 6 h | `clusters.brief_md` |
| Mizaan Original (memo) | `lib/providers/groq.ts` | every 12 h | `originals` |
| Analysis | `lib/providers/groq-analysis.ts` | 2–4 a day; human review queue at `/admin/analysis` | `analyses` |
| Short headlines | `lib/providers/groq-headline.ts` | 1 batched call per run, 10 headlines per call; each answer is checked by `shortHeadlineIssues` | `clusters.short_title` |

Rankings, clustering, sections, topics, entities, recaps and the Wall Street block use no model.

### 1.5 Market-data calls

All vendor calls go through `lib/providers/*`. Pages read through `lib/market/service.ts`, which returns `{status, value, source, asOf, delayMinutes}`.

| Provider | Use | Rate limit (free tier) |
|---|---|---|
| **Finnhub** (primary) | US quotes, company news, earnings/IPO calendar | 60/min |
| FMP | fundamentals, fallback quotes | 250/day |
| Polygon | fallback / aggregates | 5/min |
| EODHD | EOD fallback | 100/day |
| AlphaVantage | fallback | 5/min, 25/day |
| CoinGecko | crypto only (`isCrypto` in the registry) | 30/min |
| Frankfurter (ECB) | FX | — |
| FRED, World Bank | macro | — |
| Pexels | cover images (hotlinked, credited) | — |
| YouTube Data API + oEmbed | video metadata | daily quota |

- **Symbols:** 98 tracked (`content/instruments.ts`).
- **Cache TTLs** (`lib/cache/ttl.ts`):

| Key | TTL |
|---|---|
| `quoteLive` | 45 s |
| `indexStrip` | 60 s |
| `fxPair` | 5 min |
| `macroSeries` | 24 h |

- **Rate limits:** each provider has a budget guard. Batches are spaced, and 429 responses are skipped and retried on the next cycle.
- **What Finnhub's free tier cannot do:** it has no index levels and no GCC exchange data. This is the root of L1.

### 1.6 Flags, analytics, errors, tests, CI

- **Flags** (`lib/flags.ts`, environment variables):

| Flag | Default |
|---|---|
| `deals`, `navV2`, `globalV2` | on unless set to `"0"` |
| `gccPegs`, `calendar`, `chartOfDay` | off unless set to `"1"` |

  v3 asks for new flags to be **off by default**; this audit adopts that for every new flag.
- **Analytics:** none (no Vercel Analytics, no third-party tag).
- **Error tracking:** none. There is no Sentry. Errors go to Vercel logs and `job_runs`. Monitoring today:
  - `/api/health` (data freshness);
  - a stale-data email alert (`/api/cron/health-alert`);
  - `/admin/mix` (content mix);
  - `/admin/analysis` (analysis review queue).
- **Tests:**
  - 109 Vitest files, about 654 tests;
  - Playwright `e2e/smoke.spec.ts` plus visual tests;
  - `lighthouserc.json` (mobile);
  - `pnpm check:fixtures` (no fixture imports outside `lib/demo`).
- **CI:** `ci.yml` runs lint, typecheck, tests, check:fixtures and build on every push and PR. `lighthouse.yml` is manual.

---

## 2. Live issues L1–L9: reproduction and root cause (§4.2)

| ID | Reproduced on 3 Dec 2026 | Root cause in code |
|---|---|---|
| **L1** | Yes. Markets Now shows SPY / DIA / QQQ / IWM "via … ETF"; Nasdaq Composite and VIX read "Not available from Mizaan's current data sources". | `content/markets-now.ts` maps each index to a US-listed ETF proxy, or marks it `kind: "gap"`. Finnhub's free tier has no index levels, and there is no licensed source for GCC index levels (`lib/market/indices.ts`, `docs/GCC-DATA-PROVIDERS.md`). There is no index-level provider in the adapter. |
| **L2** | Yes. The "Tokyo" tab says "Before the open" next to a row stamped with a US close time (00:00 AST). | The tab's status chip comes from `lib/format/session.ts` for the tab's own exchange (TSE), but the rows are **US-listed ETFs** with US timestamps. The label and the number describe different markets. There is no single market-state engine, and labels are worked out in each component. |
| **L3** | Partly. `LiveTicker.tsx` and `TickerTape.tsx` already set `aria-hidden` on the duplicated track, pause on hover and focus, and respect `prefers-reduced-motion`. | The visible repetition comes from (a) short lists (about 8 items) looping, so the same headline comes back every few seconds, and (b) the same stories appearing in the tape, the ticker and the rails. Nothing removes a story from one module because another module already shows it. |
| **L4** | Yes. An SEC enforcement action against Morgan Stanley is labelled "Earnings"; "Opening Remarks at the Investor Advisory Committee Meeting" is labelled Earnings; an Australian "cave dweller" story appears in the Energy & Commodities rail. | The SEC headline on its own classifies as `regulation`. Clustering merged it with a same-ticker (MS) 8-K earnings filing, and a **cluster's topics are the union of its members' topics**, so it picked up `earnings`. The Energy rail matches `topics.includes("energy")` or a commodity regex on any financial-section story, and keyword topics are read from deks as well as headlines. There is no rule that regulator sources and enforcement words win over earnings. |
| **L5** | Yes. 53 of 64 homepage cards show one source. | There are many sources but few that report the same events (only 8 wires; many primary and outlet feeds are unique). Clustering uses the offline HashEmbedder plus overlap boosts, which merges exact-ticker and entity matches but misses paraphrases. |
| **L6** | Yes. Cards show "Importance N/100" with no explanation. The movers note says "Largest moves among the S&P 500 shares Mizaan tracks, from stored quotes". | The score's breakdown exists only on the story page ("Why this story is ranked here"). Cards show the number with no breakdown. The movers rule gives no universe size, market-cap minimum or delay. |
| **L7** | Yes. Qatar items are mostly QNA sport. | Only 4 Gulf sources are active, and 2 are QNA sport feeds. The mix engine (`config/content-mix.json`, `lib/news/mix.ts`) counts **all sections**, sport included, toward the regional shares. |
| **L8** | Yes. The homepage earnings/IPO calendar is empty. `/calendar` returns 404. The homepage has no video module (`/videos` works). Mizaan Edge shows one analysis plus links to the Morning Brief, Evening Wrap and Weekly Outlook. | The calendars are read **only from KV** (`readCalendars` → `cacheGet(CALENDAR_KEY)`). Production has no KV, so each instance's memory cache is empty. The `calendar_events` table is not used. The `calendar` flag is off, so `/calendar` returns 404. There is no GCC IPO source. The Edge component links to briefing pages instead of showing their content. |
| **L9** | Yes. No homepage card has a byline. | Bylines exist only on the article page and `/author/shakil-javed`. Cards have no byline or "AI-assisted" label. |

---

## 3. Lighthouse baseline (§4.3)

Lighthouse 12.2.1 ran on production from the cloud runner on 3 Dec 2026, one run per cell. Mobile uses default simulated throttling (slow 4G, 4× CPU); desktop uses `--preset=desktop`.

**Mobile**

| Page | Perf | LCP | TBT\* | CLS | TTFB | JS | 3rd-party requests | Total | A11y |
|---|---|---|---|---|---|---|---|---|---|
| Home `/` | **71** | 3.61 s | 757 ms | 0.000 | 24 ms | 138 kB / 10 | 5 (Pexels images) | 620 kB | 93 |
| Article `/news/rbi-to-conduct-…-f73c6d` | 81 | 3.97 s | 292 ms | 0.000 | 24 ms | 135 kB / 10 | 1 | 603 kB | 92 |
| Section `/news/section/markets` | 82 | 3.38 s | 208 ms | 0.000 | 25 ms | 136 kB / 10 | 0 | 528 kB | 96 |
| `/markets` | 83 | 3.56 s | 326 ms | 0.000 | 22 ms | 132 kB / 9 | 0 | 520 kB | 97 |

**Desktop**

| Page | Perf | LCP | TBT\* | CLS | TTFB | JS | 3rd-party requests | Total | A11y |
|---|---|---|---|---|---|---|---|---|---|
| Home `/` | 98 | 0.96 s | 2 ms | 0.002 | 28 ms | 138 kB / 10 | 6 | 621 kB | 93 |
| Article | 94 | 0.78 s | 3 ms | 0.002 | 22 ms | 135 kB / 10 | 0 | 605 kB | 92 |
| Section | 99 | 0.87 s | 2 ms | 0.002 | 26 ms | 136 kB / 10 | 7 | 528 kB | 96 |
| `/markets` | 100 | 0.72 s | 0 ms | 0.002 | 23 ms | 133 kB / 9 | 0 | 526 kB | 97 |

**Notes on the measurements**
- \*INP cannot be measured in a lab run. TBT is shown as the stand-in. Real INP needs field data, and there is no RUM or analytics today.
- JS sizes are transfer sizes (compressed), with the request count after the slash.
- The only third-party requests are Pexels cover images; there are no third-party scripts.
- TTFB is the server response time measured from this runner.

**Reading the results against the v3 budget (§11.6: mobile LCP < 2.0 s, JS < 170 kB)**
- JS is **within budget** (about 135 kB) and CLS is already met.
- **Mobile LCP (3.4–4.0 s) and TBT are the gaps.** The home page is worst (TBT 757 ms), driven by one client chunk with about 260 ms of script execution.
- Unused JS is about 27 kB on every page.
- Desktop is already ≥ 94 everywhere.

---

## 4. System diagram (§4.4)

```mermaid
flowchart LR
  subgraph Sources
    RSS[57 RSS/API feeds<br/>content/sources.yaml]
    EDGAR[SEC EDGAR<br/>8-K, 424B4, XBRL]
    MD[Finnhub primary<br/>FMP, Polygon, EODHD,<br/>AlphaVantage, CoinGecko]
    MAC[FRED, World Bank,<br/>Frankfurter]
    YT[YouTube Data API<br/>+ oEmbed]
    GROQ[Groq free tier<br/>gpt-oss-120b → 20b → 8b]
  end

  subgraph GHA[GitHub Actions runner]
    LOOP[pipeline.yml loop ~5 h<br/>self-redispatch]
    ING[ingest<br/>robots, English, exclusions]
    CLU[cluster + rank + sections<br/>HashEmbedder, model-free]
    AI[briefs, short headlines,<br/>Original, analysis]
  end

  subgraph Vercel[Vercel Hobby]
    CRON[/api/cron/* <br/>Bearer CRON_SECRET/]
    EOD[(1 daily cron: eod)]
    PAGES[Next.js 15 SSR pages<br/>read-only]
  end

  PG[(Neon Postgres<br/>Drizzle)]
  KV[(KV / in-memory<br/>per instance)]
  RESEND[Resend email]

  LOOP --> ING --> PG
  LOOP --> CLU --> PG
  CLU --> AI --> GROQ
  AI --> PG
  LOOP -->|HTTP| CRON
  CRON --> MD & MAC & YT
  CRON --> PG & KV
  EOD --> CRON
  RSS & EDGAR --> ING
  PG --> PAGES
  KV --> PAGES
  PAGES -->|briefing / newsletter jobs| RESEND
```

---

## 5. Top 10 risks

| # | Risk | Why | Mitigation |
|---|---|---|---|
| R1 | **Index-level licensing (L1)** | Real index levels (S&P, Dow, Nasdaq, VIX, FTSE, Nikkei…) and GCC indices (QE, TASI, ADX, DFM) need a display licence. The free tiers in use do not provide them. | Compare providers, with costs, in `docs/data-sources.md`. Until one is approved, keep the ETF proxies **labelled "ETF proxy"** and show gaps as gaps. |
| R2 | **GCC exchange data** | There is no free, licensable feed. Scraping exchange sites is out (licensing first). | Exchange disclosure feeds where the terms allow; a licensed vendor needs the owner's cost approval. |
| R3 | **60-second freshness vs free rate limits** | Finnhub free allows 60 calls/min and returns one symbol per call; there are 98 symbols. A 60-second refresh for all of them is impossible. | Tier the symbols: about 20 snapshot symbols every 60 s in market hours, the rest at 15 min. Show the delay. |
| R4 | **No shared cache (KV unset)** | Each instance has its own memory cache, so KV-only reads (calendars) come up empty. This is the direct cause of L8. | Read calendars from Postgres (`calendar_events`) with KV in front. Optionally enable Upstash's free tier (owner's call). |
| R5 | **No error tracking or field metrics** | No Sentry and no RUM, so INP cannot be measured and production errors are seen late. | Sentry's free tier (5k errors/month) and Vercel Speed Insights (free on Hobby, limited), both subject to the owner's OK. |
| R6 | **Groq free-tier caps** | The best model hits its daily cap. More LLM work (classification, fact-check, Edge content) competes for the same tokens. | Rules first, then the small model (8b) for tagging. Cache by content hash. Add a daily token budget with graceful skip. |
| R7 | **Classification accuracy (L4)** | Merging a cluster's topics takes the union of its members' topics, and keywords are read from deks. There is no eval set today. | Build the 300-headline eval set first; rules before any model; topics taken from the primary article. |
| R8 | **Clustering quality (L5)** | HashEmbedder misses paraphrases. MiniLM in the runner is possible but needs retuning. | Use MiniLM in Actions (already supported). Tune the thresholds on the eval set. Add more wire-type sources. |
| R9 | **Route collisions** | `/markets/[symbol]` would clash with `/markets/[exchange]` and duplicate `/quote/[symbol]`. `/data/*` overlaps `/economy/*` and `/calendar`. | Keep `/quote/[symbol]` as the quote page. Add `/data/*` as new pages that link to or reuse the existing ones. Add redirects, never removals. |
| R10 | **Rule conflicts** | v3 widens LLM use and changes ranking weights. CLAUDE.md limits LLM use to summaries and keeps ranking model-free and frozen. | The owner decides (see §7). Until then, every new step stays deterministic or behind a default-off flag. |

---

## 6. Phase 1–7 plan (confirmed, with recommended changes)

Every item is additive and behind a new flag that is **off by default**. Rollback is one variable per phase.

| Phase | Plan (from v3) | Recommended changes |
|---|---|---|
| **1 Data trust and quick fixes** | L1 index levels; L2 market-state engine; L3 ticker; L6 explain rankings; L8 empty states; L9 bylines | **L1:** label the proxies "ETF proxy" now. Real levels wait for a provider the owner approves with its cost (R1). **L2:** `lib/market-state.ts` + `config/exchanges.ts`, building on `lib/format/session.ts` (it already has session times and GCC holidays). Verify the times against the exchanges and cite the URLs. A tab's chip uses the state of the market its numbers come from. **L3:** dedupe by cluster ID and across modules, and a minimum list length before looping. **L8:** calendars fall back to Postgres (`calendar_events`); hide a module after 1 h empty. **L9:** "Mizaan AI Desk · AI-assisted · Built from N sources" on cards. |
| **2 More financial data** | quote pages, asset dashboards, `/data/*`, screener | Keep **`/quote/[symbol]`** as the quote page. Do not add `/markets/[symbol]`, which collides with `/markets/[exchange]`; add aliases or redirects if wanted. Asset pages: `/markets/fx`, `/commodities`, `/rates`, `/crypto`, `/gcc` (new, no clash). `/data/economy` and `/data/calendar` build on `/economy` and `/economy/calendar`. GCC data depends on R2. |
| **3 Fresher, more relevant content** | sources, entities, classifier, clustering + quotas, importance v2, live pages | **Classifier:** rules first (regulator source + "charges"/"settles" means Regulation); topics from the primary article, not the union; eval set in CI. The LLM step waits for the owner's decision on LLM scope. **Quotas:** count finance content only and cap sport (L7). Add GCC finance sources (WAM, SPA, CMA, QFMA, exchange disclosures) after a licence check. **Importance v2:** run alongside the current score behind a flag; the frozen §9 weights stay the default until the owner approves. |
| **4 Analysis engine** | structured template, numeric fact-check, citations, flagship pieces, charts | Flagship pieces need a "strongest model". Groq's free cap limits volume, and a paid model needs approval. The fact-check is deterministic against the data layer. **Edge:** show the brief and wrap content inline (fixes L8 for Edge). |
| **5 Video** | channel RSS + Data API, hub, lite embeds | **YouTube's `/feeds/videos.xml` is disallowed by robots.txt** (earlier probe), so keep the Data API and oEmbed. Lite-embed via `youtube-nocookie.com`. Add a homepage video rail. Remotion (5b) needs a cost estimate first. |
| **6 Experience and design** | tokens, homepage hierarchy, article page, My Mizaan, ⌘K, performance, a11y | **Performance first:** mobile LCP 3.4–4.0 s and home TBT 757 ms. Trim the home client chunk, give the LCP image priority and sizes, and lazy-load below-the-fold widgets. **A11y:** the home page (93) and article page (92) need fixes to reach 100. |
| **7 SEO, distribution, trust** | NewsArticle JSON-LD, news sitemap, IndexNow, RSS, OG, corrections, methodology | Much of this already exists: news sitemap, NewsArticle JSON-LD, IndexNow (`lib/indexnow.ts`), `/api/og`, RSS per section and per region (`/feed/[section]`, `/feed/region/[id]`), `/corrections`, `/methodology`, `/ai-methodology`. Phase 7 becomes gap-filling: a "How this was made" panel, OG images with a key number, and methodology updates. Social auto-posting needs the owner's OK. |

---

## 7. Conflicts with current rules: owner decisions needed

| # | Topic | Conflict | Recommendation |
|---|---|---|---|
| 1 | **LLM scope** | CLAUDE.md: "LLM use is limited to AI summaries via Groq". v3 adds an LLM classifier, entity extraction, a numeric fact-check and a strongest model for flagship pieces. | Allow Groq for classification and extraction as a fallback after rules, behind a flag. Keep ranking and clustering model-free. |
| 2 | **Ranking weights** | §9 weights are frozen by the repositioning guardrails; v3 §8.5 proposes new weights. | Compute v2 alongside the current score, show both in admin, and switch only on approval. |
| 3 | **Flag defaults** | `globalV2`, `deals` and `navV2` are on unless set to "0". v3 says default OFF. | Leave the existing flags as they are (already approved). All new flags default OFF. |
| 4 | **Paid or new services** | Index-level provider, GCC feed, Sentry, QStash/Inngest, Remotion, a paid LLM. | Present each with its monthly cost before use. QStash/Inngest are not needed (§1.2). |
| 5 | **Routes** | `/markets/[symbol]`, `/data/economy`, `/data/calendar`. | As in §6, Phase 2. |
| 6 | **Docs file** | v3 asks for `docs/data-sources.md`; `docs/DATA-LICENCES.md` and the `/data-sources` page already exist. | Create `data-sources.md` as the provider and licence register, linking to DATA-LICENCES.md. |
| 7 | **KV** | Production appears to have no shared KV. | Move calendar reads to Postgres (free). Adding Upstash's free tier is optional. |

---

# Earlier audit (2026-11-01, kept unchanged)

## Mizaan — Stack & Readiness Audit (Phase 0)

_Generated 2026-11-01. Baseline for the Claude Code Prompt Pack. No feature code
was changed to produce this document — it is a map of the system as it stands._

## 1. Framework, tooling, hosting

| Item | Value |
|---|---|
| Framework | **Next.js 15 (App Router)**, React 19 |
| Language | TypeScript 5, `strict: true` (+ `noUncheckedIndexedAccess`) |
| Styling | Tailwind v4 (`@theme inline`) + CSS custom properties; `next/font` |
| Package manager | **pnpm** (`pnpm-lock.yaml`) |
| Hosting | **Vercel** (`vercel.json`), single Next.js app (not a monorepo) |
| DB / cache | Vercel Postgres (Neon) via **Drizzle** (`lib/db/`), Vercel KV / Upstash Redis (`lib/cache/store.ts`) |
| Tests | Vitest (unit) + Playwright (`@playwright/test`, `test:e2e`) |
| Scripts | `dev build start lint typecheck format test db:* job:* test:e2e check:colors` |

**Key fact:** the app is designed to run fully **offline in "fixture mode" with
zero keys** — in-memory KV, fixture providers, and committed sample articles.
Every live provider is gated on its env key and degrades to fixtures when absent.

## 2. Data sources & APIs

All vendor calls live in `lib/providers/*` (the only place `fetch()` may target a
third party) and are cached in KV with a TTL. **Pages never call a vendor on
render** — scheduled jobs write to cache/Postgres, pages read via `lib/market/read.ts`
(KV → Postgres → fixture).

| Provider | File | Capability | Env var | Notes |
|---|---|---|---|---|
| Finnhub | `lib/providers/finnhub.ts` | quotes, profile, search | `FINNHUB_API_KEY` | **primary live quotes** (60/min) |
| FMP | `lib/providers/fmp.ts` | fundamentals + quote/profile/search fallback | `FMP_API_KEY` | 250/day |
| Polygon | `lib/providers/polygon.ts` | EOD quotes, candles | `POLYGON_API_KEY` | ~5/min |
| EODHD | `lib/providers/eodhd.ts` | EOD candles, RT fallback | `EODHD_API_KEY` | |
| AlphaVantage | `lib/providers/alphavantage.ts` | last-resort quote/candle/search | `ALPHAVANTAGE_API_KEY` | ~25/day |
| CoinGecko | `lib/providers/coingecko.ts` | crypto quotes | — (keyless) | ~30/min |
| Frankfurter | `lib/providers/frankfurter.ts` | FX (USD conversion) | — (keyless) | §7 peg support |
| FRED | `lib/providers/fred.ts` | US macro series | `FRED_API_KEY` | `/economy` |
| World Bank | `lib/providers/worldbank.ts` | macro/indicators | — | |
| Pexels | `lib/providers/pexels.ts` | cover photos (jobs only, cached) | `PEXELS_API_KEY` | reference URL only, never body |
| Groq | `lib/providers/groq.ts` | AI story summaries (jobs only, cached) | `GROQ_API_KEY`, `GROQ_MODEL` | §2 owner-approved |
| Fixture | `lib/providers/fixture.ts` | always-on fallback | — | last in registry |

Registry + failover/circuit-breaker: `lib/providers/registry.ts`, assembled in
`lib/providers/index.ts`. All server-side.

**Other env:** `CRON_SECRET`, `KV_REST_API_URL/TOKEN` (or `UPSTASH_REDIS_REST_URL/TOKEN`),
`POSTGRES_URL`, `NEXT_PUBLIC_SITE_URL`, `EMBEDDER`, `VERCEL`/`VERCEL_URL`.
Only one `NEXT_PUBLIC_*` var exists (`NEXT_PUBLIC_SITE_URL`) — **no secret is
client-exposed** today.

## 3. News pipeline

- **Ingest** (`lib/curation/ingest.ts`, `app/api/cron/ingest`): RSS via `rss-parser`,
  robots-checked (`lib/curation/robots.ts`), normalised, stored as headline + dek +
  link + timestamp + source. **No body column, ever** (`lib/db/schema.test.ts` guards it).
- **Cluster** (`lib/curation/cluster.ts`, `pipeline.ts`): embeddings (default
  `HashEmbedder`, offline; `all-MiniLM-L6-v2` in the Actions runner when
  `EMBEDDER=minilm`) + overlap boost, single-link within 48h.
- **Rank** (`lib/curation/rank.ts`): weighted sources/tier/market-move/primary × recency.
- **Classify / section** (`lib/curation/classify.ts`, `section.ts`, `content/sections.yaml`):
  deterministic keyword rules. **Model-free.**
- **Summaries**: Groq (`lib/providers/groq.ts`), jobs/backfill only, cached, original prose.
- **Storage**: Postgres via Drizzle (`lib/db/queries/articles.ts`, `wire.ts`).
  Zero-key demo reads committed fixtures (`fixtures/articles.ts`, `articles-body.ts`).

**Scheduling:** one Vercel cron (`vercel.json`: `/api/cron/eod` daily 22:00 UTC);
real intraday cadence runs via GitHub Actions (`.github/workflows/{quotes,ingest,cluster,macro,eod}.yml`)
calling the authed `/api/cron/*` routes.

## 4. Current SEO

| Area | State | File |
|---|---|---|
| Canonical host | `https://www.mizaan.tech` (prod default) | `lib/site.ts` |
| Root metadata | title template `%s · Mizaan Intelligence`; home title just "Mizaan Intelligence" | `app/layout.tsx` |
| Per-route metadata | present on articles; **generic/missing on many routes** | various `page.tsx` |
| JSON-LD | Organization + WebSite(SearchAction) site-wide; NewsArticle on articles | `app/layout.tsx`, `app/news/[slug]/page.tsx` |
| Sitemap | `app/sitemap.ts` (single file — **not yet a split index**) | |
| robots | `app/robots.ts` | |
| RSS | `/feed.xml` only (**no per-section feeds**) | `app/feed.xml/route.ts` |
| OG image | `/api/og` (static title/kicker from query — **not yet per-slug/symbol**) | `app/api/og/route.tsx` |
| Breadcrumbs / author / news-sitemap | **absent** | — |

## 5. Current analytics

**None.** No GA4, Vercel Analytics, Clarity, or Search Console tag anywhere
(`grep` for `gtag`/`@vercel/analytics`/`clarity` → 0 hits). No consent notice.

## 6. Sample / placeholder data (Phase 1 & 2 targets)

- **Fixtures (by design, zero-key mode):** `fixtures/{articles,articles-body,universe,quotes,candles,indices,macro,markets-extra,cover-images,fundamentals}.ts`.
- **User-facing "sample/illustrative" labels** (honest provenance today; Phase 1
  replaces with real source + timestamp once live keys flow, else hides):
  `components/market/Provenance.tsx` (`SampleTag`, "Sample data — not live market data"),
  `components/market/{Movers,AssetTabs,Fundamentals,TickerTape}.tsx`,
  `app/markets/page.tsx`, `app/markets/screener/page.tsx`, `app/page.tsx`, `app/news/[slug]/page.tsx`.
- **GCC indices** (`fixtures/indices.ts`: TASI/ADI/DFMGI) are **illustrative** — no
  configured provider returns real QSE/Tadawul/ADX/DFM EOD values yet (Phase 1 must
  wire a real source or hide the GCC spotlight).
- QAR peg constant: `lib/currency/peg.ts` (3.64).

## 7. Security posture

- ✅ No `NEXT_PUBLIC_*` secret; all provider keys read server-side only.
- ✅ Cron routes authed with `CRON_SECRET` (timing-safe), `lib/jobs/auth.ts`.
- ✅ No article body text stored (schema-guarded).
- ⚠️ **No rate limiting** on public `/api/*` data routes (`/api/market/*`, `/api/wire/search`).
- ⚠️ **No security headers** (HSTS, nosniff, Referrer-Policy, X-Frame-Options, CSP) in `next.config.ts`.
- ⚠️ No `.env.example`; no git-history secret scan on record.
- ⚠️ No AI-crawler policy in `robots.ts` (GPTBot/CCBot/ClaudeBot).
- ℹ️ Data-licence/commercial-display rights not yet documented (Phase 9 / manual).

## 8. Ten-bullet summary

1. Next.js 15 App Router on Vercel, pnpm, TS strict; **not a monorepo**.
2. Runs fully offline in **fixture mode (zero keys)** — removing fixtures without live keys blanks the site (**Phase 1 dependency**).
3. All vendor calls isolated in `lib/providers/*`, cached in KV; pages read cache→DB→fixture and never call a vendor on render.
4. **Finnhub** is the live-quote primary; GCC indices have **no real source** yet (illustrative).
5. News pipeline (ingest→cluster→rank→classify) is **deterministic/model-free**; only summaries use Groq.
6. SEO basics exist (canonical host, Org/WebSite/NewsArticle JSON-LD, sitemap, robots, one RSS) but lack per-route titles, split sitemaps, news-sitemap, breadcrumbs, author entity, per-slug OG.
7. **No analytics or consent** of any kind.
8. "Sample/illustrative" labels are deliberate honesty, not bugs — they convert to real source stamps only once live data flows.
9. Security gaps: no rate limits, no security headers, no `.env.example`, no AI-crawler policy.
10. No secret is currently exposed client-side; `CRON_SECRET` protects internal routes.

## 9. Cross-cutting note for later phases

Phase 1 ("remove all sample data") and Phase 2 ("every story needs a real
resolving source URL") **presuppose live provider keys + a populated Postgres**.
With zero keys the honest path is to *hide* empty widgets (return `null`), not to
invent data. Sequence the live-data keys (Finnhub, FRED, KV, Postgres — see
`DEPLOY.md`) **before** Phase 1/2 can show real numbers; until then those phases
build the validation/dedup machinery and the hide-when-empty behaviour.
