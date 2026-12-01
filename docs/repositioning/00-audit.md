# Phase 0 audit: global repositioning

Date: 30 November 2026. Branch: `feat/global-repositioning` (from `main` at `c6ebc87`).
Scope: read-only. Nothing in the site, data, pipeline or database was changed to
write this report.

---

## 1. Architecture summary

| Area | What is there today |
| --- | --- |
| Framework | Next.js 15 App Router, React 19, TypeScript strict, Tailwind v4. One app, deployed on Vercel (Hobby). |
| Pages | Homepage, `/news` (wire, filters by section, topic, ticker and `region=gcc`), `/news/section/[section]`, `/news/[slug]` story pages, `/analysis/[slug]` (Mizaan Original), `/briefing` and `/briefing/[date]`, `/recap/[slug]`, `/markets`, `/markets/[exchange]`, `/markets/screener`, `/quote/[symbol]`, `/economy` (+ indicator and calendar pages), `/calendar` (behind a flag), `/deals`, `/sections`, `/videos`, `/newsletter`, and the trust pages (`/about`, `/methodology`, `/ai-disclosure`, `/editorial-policy`, `/corrections`, `/terms`, `/privacy`, `/contact`). |
| Feeds and SEO | `/feed.xml`, `/feed/[section]` (RSS, 50 items), `/sitemap.xml` index with pages, news articles, quotes and recaps, a Google News sitemap (`/news-sitemap.xml`), and `NewsArticle` JSON-LD on story pages (`lib/seo.ts`). |
| Data layer | Postgres via Drizzle (`lib/db/schema.ts`, 10 committed migrations). Tables: sources, articles (no body column, by rule), clusters, cluster_articles, recaps, instruments, quotes, candles_daily, fundamentals, fx_rates, macro_series, macro_obs, calendar_events, videos, video_playlists, photo_sets, originals, job_runs. KV cache is coded but **not configured** in Vercel, so the cache is per instance. |
| News pipeline | `lib/curation/*`. Ingest of RSS and API sources from `content/sources.yaml` (robots.txt is checked inside the fetcher). After that, everything is deterministic: dedupe, quality filter, embed (hash embedder), cluster, then classify section, topics, entities and region by keyword rules. Rank by sources, tier, market move and primary source, times a recency factor. No model in the ranking loop. |
| AI | Groq only (`lib/providers/groq.ts`), only in scheduled jobs, and the output is cached. It writes two things: (a) a 400–550-word AI brief per story, and (b) the "Mizaan Original" every 12 h. Both have grounding checks for figures and institutions, Qatar exclusion checks, and a labelled disclaimer. |
| Scheduling | GitHub Actions `pipeline.yml` loops for about 5 h and re-dispatches itself. Each cycle runs ingest + cluster + AI. Quotes run every 15 min in the US session and hourly otherwise; macro runs once per run. Other jobs: `quotes.yml` (*/5), `macro.yml`, `eod.yml`, `briefing.yml`, `newsletter.yml` (03:37 UTC = 06:37 Doha). Vercel has one daily cron. |
| Rules files | `CLAUDE.md` (standing rules, owner decisions with dates) and `docs/IMPLEMENTATION_PLAN.md`. |

---

## 2. Market data: what the current sources supply

**Sources in use.**

| Data | Provider | Notes |
| --- | --- | --- |
| Equities and ETFs | Finnhub | Primary; free tier, 60 calls/min. FMP, Polygon, EODHD and Alpha Vantage are fallbacks. |
| Crypto | CoinGecko | Keyless. |
| FX | Frankfurter | ECB daily reference rates. |
| Rates, oil and gas | FRED | Daily series. |
| Gulf currency pegs | Fixed official pegs | `content/gcc-pegs.ts`. |

**Refresh.** Quotes are fetched by scheduled jobs and served from the cache and Postgres; pages never call a vendor.
- A run prices 28 equities on a rotating cursor, so every tracked symbol refreshes within a few runs.
- Crypto and the index board are refreshed every run.
- FRED and ECB data are daily.

**Latency.** Every price already carries source, time and delay (`PriceStamp`), and `DataDelayedBanner` exists. There is **no licensed index feed**: US indices are shown through the ETFs that track them, labelled "via SPY" and so on, and the fund's price is never shown as the index level (owner decision, 27 Nov).

**Gulf prices.** There are no Gulf prices or index levels at all. The TradingView widget was removed on 28 Nov. `docs/GCC-DATA-PROVIDERS.md` sets out the options; each needs a paid licence and your decision.

**Legend.**
- **Yes**: we hold a real value today.
- **Proxy**: an honestly labelled ETF or a daily series stands in for it.
- **No**: not available from current sources (a data gap).

### US

| Instrument | Status | How |
| --- | --- | --- |
| Dow Jones | Proxy | DIA ETF |
| S&P 500 | Proxy | SPY |
| Nasdaq Composite | **No** | QQQ tracks the Nasdaq 100, not the Composite |
| Nasdaq 100 | Proxy | QQQ |
| Russell 2000 | Proxy | IWM |
| VIX | **No** | — |

### Europe

| Instrument | Status | How |
| --- | --- | --- |
| FTSE 100 | Proxy (country) | EWU (MSCI UK); labelled "UK", never "FTSE" |
| DAX | Proxy (country) | EWG (MSCI Germany) |
| CAC 40 | **No** | A France fund (EWQ) would need adding to the tracked list; see Q3 |
| Euro Stoxx 50 | **No** | A fund (FEZ) would need adding; see Q3 |

### Asia

| Instrument | Status | How |
| --- | --- | --- |
| Nikkei 225 | Proxy (country) | EWJ (MSCI Japan) |
| Hang Seng | Proxy (country) | EWH (MSCI Hong Kong) |
| Shanghai Composite | **No** | — |
| Nifty 50 | Proxy (country) | INDA (MSCI India); one card for India |
| Sensex | Proxy (country) | Same INDA card |
| KOSPI | **No** | A fund (EWY) would need adding; see Q3 |

### GCC

| Instrument | Status | How |
| --- | --- | --- |
| QE General | **No** | Licensed feed needed. iShares MSCI Qatar (QAT) is a possible labelled proxy; see Q3 |
| Tadawul TASI | **No** | Same; MSCI Saudi (KSA) proxy possible |
| ADX General | **No** | MSCI UAE (UAE) proxy possible; it covers ADX and DFM together |
| DFM General | **No** | Same UAE fund |
| Boursa Kuwait | **No** | MSCI Kuwait (KWT) proxy possible |
| MSX 30 (Oman) | **No** | No proxy known |
| Bahrain All Share | **No** | No proxy known |

### Commodities

| Instrument | Status | How |
| --- | --- | --- |
| Brent | Yes (daily) | FRED DCOILBRENTEU, about one day behind |
| WTI | Yes (daily) | FRED DCOILWTICO |
| Natural Gas | Yes (daily) | FRED DHHNGSP (Henry Hub spot) |
| Gold | Proxy | GLD ETF |
| Silver | **No** | SLV fund could be added; see Q3 |
| Copper | **No** | CPER fund could be added; see Q3 |

### FX

| Instrument | Status | How |
| --- | --- | --- |
| EUR/USD | Yes (daily) | ECB reference rate |
| GBP/USD | Yes (daily) | ECB |
| USD/JPY | Yes (daily) | ECB |
| USD/INR | Yes (daily) | ECB |
| USD/QAR | Yes (fixed peg) | Official peg 3.64; shown as a peg, not a market rate |
| USD/SAR | Yes (fixed peg) | 3.75 |
| USD/AED | Yes (fixed peg) | 3.6725 |
| DXY | Proxy | UUP fund; never shown as a DXY level |

### Rates & Crypto

| Instrument | Status | How |
| --- | --- | --- |
| US 2Y yield | Yes (daily) | FRED DGS2 |
| US 10Y yield | Yes (daily) | FRED DGS10 |
| Bitcoin | Yes | CoinGecko |
| Ethereum | Yes | CoinGecko |

**Data gaps for your decision:**
- No source at all: Nasdaq Composite, VIX, Shanghai Composite, Oman MSX 30, Bahrain All Share.
- No source today, but a labelled fund on the existing provider could cover them (see Q3): CAC 40, Euro Stoxx 50, KOSPI, Silver, Copper.
- All seven Gulf indices have no value. Qatar, Saudi, UAE and Kuwait could be covered by labelled MSCI country funds on the existing provider (Q3); real index levels need a licensed feed.
- Only daily or proxied values (never intraday): every true index level, plus oil and gas, which are daily from FRED.

The "Delayed" and "Last updated" labels the brief asks for already exist per value. Showing them in Doha time is a presentation change.

---

## 3. Content inventory (live site, 30 Nov)

The wire holds **371 stories** (14-day window; same count in the news sitemap).

### By section

The counts come from the live section RSS feeds, which are capped at 50, so 50 means "50 or more".

| Section | Stories |
| --- | --- |
| Economy | 50+ |
| General | 50+ |
| Sports | 33 |
| Markets | 29 |
| Investment Banking | 29 |
| Science | 29 |
| Venture Capital | 24 |
| World | 22 |
| Eureka | 14 |
| Health | 13 |
| Culture | 7 |
| Real estate | 4 |
| Technology | 4 |
| Private Equity | 2 |
| Crypto | 1 |

Sports, Private Equity, Investment Banking and Venture Capital all exist as sections with their own pages and feeds.

### By region

Region is tagged today, deterministically (`lib/curation/region.ts`):
- the six GCC countries (QA, SA, AE, KW, BH, OM);
- "GCC" for stories about two or more of them;
- "GLOBAL" for everything else.

There is **no tag for Egypt, Jordan or wider MENA**, and **no secondary region**.

On the live wire, about **70 of 371 stories (≈19%) carry a Gulf tag**. The other ≈81% are global. I could not split the 19% by country from outside the database. The Qatar editorial exclusions (no Qatar Central Bank news, nothing on Qatar politics, government or diplomacy) are enforced at ingest, cluster and read time, and they remove a large share of Qatar's wire volume.

---

## 4. Where each new feature plugs in

**Frozen** below means it would touch something guardrail 1 freezes.

### Phase 1: positioning and voice

| Feature | Plug-in point | Additive? |
| --- | --- | --- |
| `POSITIONING.md` + rules-file section | New doc, plus an appended section in `CLAUDE.md` | Yes |
| Meta titles, descriptions, OG and About framing | `lib/site.ts`, `content/brand.ts`, page `metadata` exports, `/about` | Yes; no article content |

### Phase 2: market snapshot

| Feature | Plug-in point | Additive? |
| --- | --- | --- |
| Global ticker bar | `components/market/TickerTape.tsx` and `IndexBoard.tsx` already render site-wide from stored values | Yes (presentation) |
| Markets Now tabs | New component reading `lib/market/service.ts` (`getQuote`/`getSeries`), FRED series, ECB FX and pegs | Yes. Only instruments listed as Yes or Proxy in §2; the rest show "—" |
| Market status chips | `components/layout/MarketStatus.tsx` and `SessionClocks.tsx` plus the GCC holiday calendar already compute open/pre/closed | Yes |
| Story "Market reaction" chips | Story pages already show chips for the story's tickers. Extend with a new deterministic matcher for indices, commodities and FX | Yes |

### Phase 3: mix and freshness

| Feature | Plug-in point | Additive? |
| --- | --- | --- |
| Geo-tags `primary_region` + `secondary_regions` | New columns on `clusters` (migration adds only), filled by a new tagging step after clustering | Yes for the schema. **An AI classifier is frozen** (see Q1); a rules-based one is not |
| Mix engine + `/config/content-mix.json` | A new selection layer between `readWire()` and the homepage/feed lists (`lib/news/homepage.ts`) | Yes; rankings are unchanged, selection only |
| Freshness and breaking banner | `lib/news/homepage.ts` and `lib/curation/freshness.ts` already demote stale stories. The banner is a new component driven by deterministic triggers | Yes |
| Mix dashboard (admin) | New route protected by a secret (there is no admin login today) | Yes |

### Phase 4: AI analysis layer

| Feature | Plug-in point | Additive? |
| --- | --- | --- |
| Analysis pipeline | A new task in the scheduled pipeline next to the Original, writing to a new table | Yes for code. Uses Groq under the existing rule; see Q1 and Q5 |
| Verification step | Extends the pattern of the existing grounding checks, in new code | Yes |
| Recurring products | Two of the four exist: Morning briefing (07:00 Doha) and the weekly wrap. **GCC Market Close needs GCC index data, which we don't have.** Evening Wrap would be new | Yes, apart from the data gap |
| Connect the dots | Deterministic links from shared entities, tickers and topics | Yes |
| Explain simply + glossary | Presentation plus a curated glossary file | Yes |
| Sentiment / impact tags | **AI per story; see Q1 and Q6** | Conflicts |
| Ask Mizaan | **Runs a model on page request; see Q1** | Conflicts |

### Phase 5: layout, navigation and articles

| Feature | Plug-in point | Additive? |
| --- | --- | --- |
| Homepage layout | `app/page.tsx` | Yes (presentation) |
| Navigation | `components/layout/Header.tsx` and `MobileTabBar.tsx`. New groupings (Companies, Energy, Banking & Finance) are views over existing topics and sections; old URLs stay | Yes |
| Article page | Already has key takeaways (for AI-briefed stories), ticker chips, "Report an error", related stories and reading progress | Yes |
| Most read / Trending | **No view counter exists.** It needs a new table and a lightweight beacon | Yes, but new data collection; see Q8 |

### Phase 6: trust and SEO

| Feature | Plug-in point | Additive? |
| --- | --- | --- |
| Trust pages | Five exist: editorial policy, methodology, AI disclosure, corrections and terms. **New:** a Data Sources & Latency page and a Disclaimer page | Yes |
| SEO | NewsArticle JSON-LD, news sitemap, canonical tags and section RSS exist. **New:** region RSS and region landing pages | Yes |
| Newsletter | Resend is wired in code and a daily send exists. **Signups are switched off** because `RESEND_API_KEY` and `RESEND_AUDIENCE_ID` are not set in Vercel | Yes; your action to switch on |

---

## 5. Risks and frozen areas

1. **AI use is limited by an existing rule.** CLAUDE.md allows the LLM for AI summaries via Groq only, in scheduled jobs, cached, and keeps ranking and classification model-free. Your guardrail 5 keeps that rule. Four items in the brief would break it:
   - the AI geo-classifier;
   - per-story sentiment and impact tags;
   - "Ask Mizaan", which answers on request;
   - AI takeaways back-filled for every old story.
2. **Gulf market data does not exist on current sources.** The GCC tab, the GCC Market Close product and GCC IPO calendars cannot show real values without a licensed feed. That is a paid service, which needs your named approval and cost.
3. **The 50/20/10/10/10 mix collides with supply.**
   - Today ≈19% of stories are Gulf-tagged in total, against a target of 50%.
   - Qatar at 20% is hard under the strict Qatar exclusions.
   - There are no Egypt or Jordan sources and no MENA tag.

   Enforcing the mix on the homepage means one of two things: thinner Middle East slots backfilled per your shortfall rule, or more Gulf and MENA sources. Adding sources changes `content/sources.yaml`, which you may count as content-generation config (Q4).
4. **Groq free-tier capacity.** Briefs, the Original and the new analysis pipeline all share daily per-model limits. More AI products mean fewer story briefs per day unless volume is capped. Groq has paid tiers, which need your approval.
5. **Cold-instance blanks.** With no Vercel KV, a burst of traffic can briefly render empty section pages on fresh server instances (seen in the 28 Nov smoke test). Turning on Vercel KV (free tier) in your account fixes this. It matters more once the site is pitched to a wider audience.
6. **Rules that clash.**
   - CLAUDE.md's design system (warm charcoal and brown accent, Newsreader, Geist) and the 12 Nov rule "markets and economy LEAD, GCC first" are positioning/homepage rules. Your brief supersedes them, and I will record that.
   - The CLAUDE.md performance targets (LCP < 2.0 s, CLS < 0.05) are stricter than the brief's. I will keep the stricter ones.
   - "Do not remove or rename a section" stays: new nav groups are added, nothing is renamed.
7. **Branching.** Past releases went `claude/…` → `prelaunch/hardening` → `main`. As instructed, this work lives on `feat/global-repositioning` and nothing is merged or deployed without your approval.

---

## 6. Questions for you

**Q1. AI scope.** Which of these may use the LLM (Groq, scheduled, cached)? My recommendation is in brackets.
- (a) Geo-tagging. [**Rules only.** Extend the existing deterministic tagger with MENA countries, exchanges and companies, and secondary regions. No AI.]
- (b) Sentiment and impact tags. [**Not AI.** Show "Impact: High / Medium / Low" from the existing importance score and the actual market move. Drop Bullish/Bearish, which reads close to buy/sell language.]
- (c) The new analysis pipeline. [**Yes**, Groq, scheduled, a few pieces a day.]
- (d) Back-filled key takeaways for old stories. [**Only for stories that already have an AI brief.** Takeaways are extracted from it, which is already done today.]
- (e) Ask Mizaan. [**Defer.** It needs a model call per question, on request. That breaks the "never on page render" rule and is a cost item. I will propose a design and cost first, as the brief says.]

**Q2. GCC prices.** For the GCC tab and the GCC Market Close, do you want to:
- (a) start the licence enquiry in `docs/GCC-DATA-PROVIDERS.md` (QSE directly, or Twelve Data); or
- (b) ship the tab as an honest "—, licensed feed pending" state for now?

**Q3. More labelled funds on the existing provider.** Adding these US-listed funds to the tracked list uses the same provider and fetch code, with labelling like today's board ("Qatar · MSCI Qatar · via QAT"):
- Gulf: QAT, KSA, UAE, KWT
- Europe and Asia: EWQ, FEZ, EWY
- Commodities: SLV, CPER

It is a configuration change, not a new API. It also means about nine more symbols in the rotation, so each symbol refreshes a little less often. Approve or not?

**Q4. Content supply for the mix.** May I propose new Gulf and MENA sources for `content/sources.yaml`, under the existing licence-note rule? Candidates are Saudi Press Agency, WAM, Kuwait's KUNA, Oman's ONA, Bahrain's BNA and Egypt's MENA, each checked with the probe workflow. Or should the mix use only what is ingested today, with the shortfall rule logging the gap?

**Q5. Analysis volume.** How many AI analysis pieces a day? I suggest 2–4, plus the recurring products. Should they replace the 12-hourly Mizaan Original, or run alongside it?

**Q6. Rest of Middle East.** Is a new "MENA" region bucket (Egypt, Jordan, Iraq, Lebanon, North Africa) acceptable as a tag value next to the GCC ones?

**Q7. Tagline placement.** Is the tagline only for metadata and the About page, or also under the wordmark? CLAUDE.md says not to change the logo, so I would add a separate line and leave the wordmark untouched.

**Q8. Most read.** Most read needs first-party view counting: an anonymous count per story, no cookies, stored in Postgres. Acceptable, and should the privacy page say so? Otherwise I will use "Trending" by ranking score instead.

**Q9. Owner actions that unblock parts of this.**
- Set `RESEND_API_KEY` and `RESEND_AUDIENCE_ID` in Vercel to open newsletter signups.
- Turn on Vercel KV (free tier) for the project.

Phase 1 will not start until you approve this audit.
