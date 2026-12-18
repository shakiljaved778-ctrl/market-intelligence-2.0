# Mizaan 2.0 changelog

Every Mizaan 2.0 change ships behind a feature flag that is off by default.
Rollback for any line: unset the flag in Vercel (Project → Settings →
Environment Variables) and redeploy. Stored data is never changed by these
flags; they change what is shown.

## Workstream 1 — live-defect fixes (`NEXT_PUBLIC_FLAG_M2_WS1`)

### Changed

| Audit # | Change | Where |
|---|---|---|
| 1 | The LIVE wire renders one list (scrolls sideways); the duplicated marquee track is no longer in the page | `components/home/HomeV2.tsx` → `LiveTicker loop=false` |
| 2 | A market-move Breaking banner names its provider and as-of date ("FRED (EIA) · 8 Dec 2026") | `lib/news/breaking.ts`, `breaking-read.ts`, `BreakingBanner.tsx` |
| 2, 14 | Contradiction check: a move is held when a story of the last 48 h about the same instrument states the opposite direction | `lib/news/contradiction.ts` |
| 3, 10, N5 | Internal wording replaced with reader-facing text ("GCC index data coming soon", "Earnings and IPO dates coming soon", "Price history … is coming soon") | HomeV2, `content`/`lib/market/markets-now.ts` (`readerRow`), `lib/data/dashboards.ts`, `/data/*`, `/data-sources`, `PriceHistory`, `PriceChart` |
| 4, 19 | Top stories and the region rails take financial sections only (5.2) | `lib/news/home-v2.ts` |
| 5 | Label rule table (5.3): Earnings, Deal, Big mover, Fiscal policy, Federal Reserve and IPO keep their label only when their rule holds; a US enforcement story becomes "Regulation"; otherwise the story leaves the Wall Street block. Topics come from the main report with the enforcement rule | `lib/news/labels.ts`, `wall-street.ts` (`checkedKind`), `read.ts` |
| 5 | A government decision about athletes (bans, visas, sanctions) is not in the Sports block | `lib/news/home-v2.ts` |
| 6 | Tickers come from the main report only, and an ambiguous company name (Amazon, Apple, Shell…) needs the ticker or a corporate context | `lib/news/ticker-guard.ts`, `read.ts` |
| 7 | Translated release headlines ("ADGM presenta el …") are hidden like other non-English stories | `lib/curation/language.ts` (`headlineLanguage`), `read.ts` |
| 8 | The hero date carries the year. A last close reads "Prior close · 9 Dec 2026, 16:00 New York (00:00 Doha)", and every stamp carries the year | `HomeV2.tsx`, `lib/market/provenance.ts` (`stampTextM2`) |
| 12, 13 | AI text is shown through a post-generation validator. A weekday the sources do not support is corrected from the source date. Sentences that lean on unnamed "traders", "analysts", "market participants", "observers" or "sources" are removed unless the cited sources mention them. Stored text is unchanged | `lib/news/ai-validator.ts`; article page and Mizaan Edge pieces |
| 14 | Market-reaction chips show their stamp (provider and time) on screen | `components/market/MarketReaction.tsx` |
| 15 | The price chart leaves "Loading…" when its request fails and shows the empty state | `components/chart/PriceChart.tsx` |
| 16 | "Gulf impact" shows on a Mizaan Edge piece only when its title or takeaways name a Gulf entity, instrument or policy (or oil and gas); otherwise "Global lens" | `lib/news/labels.ts` (`edgeLensLabel`) |
| 18 | Trending takes financial stories only and leaves out routine notices (auction results, letters, statements) | `lib/news/home-v2.ts` (`isRoutineNotice`) |

### Part 2 — P2 and P3 (same flag)

| Audit # | Change | Where |
|---|---|---|
| 17 | The ticker tape shows USD/QAR at the official peg; switching USD/QAR reloads the page so every figure changes at once (a soft refresh could be answered from the router cache) | `TickerTape.tsx`, `CurrencyToggle.tsx` |
| 19 | A Gulf region rail with fewer than 3 stories is topped up from the nearest Gulf region, under "Also from the region" | `lib/news/home-v2.ts`, `HomeV2.tsx` |
| 20 | Mizaan Edge cards show the lead takeaway (two lines, through the AI-text validator). The chart thumbnail follows in WS4 (`/api/chart-image`) | `EdgeBand.tsx` |
| 22 | One rounding rule (half away from zero), and a sector's average is the average of its shown tiles. Utilities and Real Estate are quoted (NEE, DUK, SO, AEP, EXC, AMT, PLD, EQIX, SPG, PSA — six new to the universe), so the heatmap covers all 11 sectors | `lib/format/round.ts`, `SectorHeatmap.tsx`, `lib/jobs/tracked.ts` (`M2_SECTOR_FILL`), `content/instruments.ts` |
| 23 | Related stories: same entity, then same ticker, then same sector (topic), newest first; unrelated stories are left out | `lib/news/related.ts`, article page |
| 24 | The story page photo has alt text ("Illustrative photo for: …" with its credit). Card photos keep an empty alt because they sit inside the headline link | `CoverArt.tsx`, article page |
| 26 | Screener: instruments without a current price are listed, greyed, with the reason ("Price coming soon", "GCC prices coming soon") | `/markets/screener` |
| 27 | The briefing archive renders per request (it was built once, empty) and shows the latest briefing's ranked stories | `/briefing` |
| 29 | Footer menus are named "Footer: …" so they are not confused with the header's "Sections" | `Footer.tsx` |
| 30 | Session hours cite each exchange's published calendar | `SessionClocks.tsx` |

Not changed in part 2: #21 (labels already present), #28 (article pages show one inline prompt plus the footer form, as asked), #25 (quote fundamentals, peers and news are WS5), and the URL-pattern part of #29 (redirect plan in WS6, so no URL moves now).

### Hidden (restored by unsetting `NEXT_PUBLIC_FLAG_M2_WS1`)

| Element | Reason |
|---|---|
| Markets Now rows with no data source: Nasdaq Composite, VIX, CAC 40, Euro Stoxx 50, Shanghai Composite, KOSPI, Silver, Copper | Showed internal wording ("Not available from Mizaan's current data sources"). They return when WS3 adds a source |
| A Breaking banner or reaction chip whose move contradicts a recent story on the same instrument | Contradiction hold (6.3); logged as `[breaking] held …` / `[reaction] held …` |
| Sentences of AI text with unattributed voices | Validator (5.7); logged as `[ai-validator] <slug>: removed …` |
| Stories with a translated (non-English) headline | English-only rule (5.6) |
| Sport, science, culture and lifestyle stories in Top stories, region rails and Trending | Finance blocks (5.2); they stay in their own sections |
| Sports-politics stories in the Sports block | Not sport (#5) |
| Wall Street block stories whose label rule fails | No confident label (5.3) |
| Tickers on stories that only name an ambiguous word (e.g. "Amazon" the river) | Ticker needs an entity match (5.4) |

## Workstream 2 — editorial engine (`NEXT_PUBLIC_FLAG_M2_WS2`)

New layers after the existing pipeline; the stored importance score, stored
text and generation prompts are unchanged.

| Spec | Change | Where |
|---|---|---|
| 5.1 | Materiality score 0–100: market move against the instrument's typical move (30), issuer or policy scope (25), independent sources (20), GCC relevance (15), freshness over 24 h (10). Computed when read; the importance score stays stored and on the methodology page | `lib/news/materiality.ts` |
| 5.2 | Top stories need materiality ≥ 60, from financial sections; fewer are shown rather than padded. The lead is the highest-scoring of them with a photo or a linked instrument. Breaking needs ≥ 75, 2+ independent sources and a confirming move (≥ 0.5% in a linked instrument, not against the headline, recorded no earlier than 2 h before the story); a market move with no story is no longer Breaking. An editor's Developing story still comes first | `lib/news/home-v2.ts`, `breaking.ts` (`breakingStoryM2`), `breaking-read.ts` |
| 5.3 | Label rule table (from WS1) | `lib/news/labels.ts` |
| 5.4 | Curated GCC alias table (QNB, Industries Qatar, Aramco, Emirates NBD, FAB, QIA, PIF …) for entity matching and GCC relevance | `content/gcc-aliases.ts` |
| 5.5 | Same-event merge: shared entity + same event type + within 48 h + headline similarity ≥ 0.6 → one card with every report's sources ("N sources"); the merged story keeps its own link | `lib/news/merge-events.ts`, `read.ts` |
| 5.6 | English-only (from WS1) | — |
| 5.7 | Claim support on the story page: an AI sentence stating a figure that no cited source and no stored value beside it contains is removed (with the WS1 voice check) | `lib/news/tiers.ts` (`supportedOnly`) |
| 5.8 | Weekdays from data (from WS1) | `lib/news/ai-validator.ts` |
| 5.9 | Story tiers: Tier 1 (3+ sources) full article; Tier 2 (2 sources, or materiality ≥ 40) lead and sourced details only, ≤ ~200 words; Tier 3 (1 source, materiality < 40) wire line — headline, summary and source link, no AI text | `lib/news/tiers.ts`, story page |

Thresholds (60 top, 75 breaking, Tier 1 at 3 sources, Tier 2 at materiality 40)
live in `config/m2-editorial.json`, so they can be tuned without code. Owner
decision 2026-12-10 (after the replay): interim values Top ≥ 40 and Tier 2
for every single-source story (no bare wire lines); Breaking stays at 75.

Top stories fill (owner decision 2026-12-10, option 2, after the replay found
only one story in seven days at ≥ 40): when fewer than four stories pass the
gate, the block is filled with the next-highest-scoring fresh financial
stories. They come after the stories that passed and their label reads
"Also today · …" (`HomeV2.topFill`, `lib/news/home-v2.ts`). The replay counts
them apart from the gated Top 5.

Not in this change (owner decision 2026-12-10, no paid Groq): 5.10 content
clock notes, 5.12 Gulf-impact paragraphs and longer Tier 1 syntheses need more
AI output than the free tier allows. The Morning Brief (07:00 Doha), Evening
Wrap and Weekly Outlook pages already exist; 5.11 is the existing mix layer
and its dashboard (`/admin/mix`), with deviations logged.

### Hidden by `NEXT_PUBLIC_FLAG_M2_WS2` (restored by unsetting it)

| Element | Reason |
|---|---|
| Top stories below materiality 60 | Gate (5.2) |
| Market-move Breaking banners with no confirming story | Breaking gate (5.2) |
| AI text on Tier 3 stories; Background / What to watch sections on Tier 2 stories | Tiers (5.9) |
| AI sentences with figures no source states | Claim support (5.7); logged as `[claims] <slug>: removed …` |
| Separate cards for the same event | Merged into one card (5.5) |

## Workstream 3 — data truth layer, part 1 (flag `NEXT_PUBLIC_FLAG_M2_WS3`)

Rollback: unset `NEXT_PUBLIC_FLAG_M2_WS3` in Vercel and redeploy.

| Spec | Change | Where |
|---|---|---|
| 6.4 US | Nasdaq Composite via ONEQ (labelled ETF proxy); VIX from FRED's daily Cboe close (`VIXCLS`), shown as a level | `content/markets-now-m2.ts`, `lib/economy/series.ts` (`M2_WS3_SERIES`) |
| 6.4 Europe / Asia | France via EWQ, Euro Stoxx 50 via FEZ, China A-shares (CSI 300) via ASHR, South Korea via EWY. A country fund is named by its country; the Shanghai Composite and KOSPI names are not claimed by funds that do not track them | `content/markets-now-m2.ts` |
| 6.4 Commodities | Silver via SLV, copper via CPER (Brent, WTI, Henry Hub and gold were already there) | same |
| 6.4 FX | USD/BHD 0.376 and USD/OMR 0.3845 at their official pegs; USD/KWD shown as "Basket" with the Central Bank of Kuwait's regime, never a number | same, `lib/market/markets-now.ts` (`pegRow`) |
| 6.4 Rates | US 30-yr (FRED `DGS30`), SOFR (FRED `SOFR`, new) and the 2s10s spread (FRED `T10Y2Y`) in basis points | same |
| 6.4 Crypto | The tab lists the 10 coins with the largest stored CoinGecko market cap (from the 18 already quoted) | `lib/market/markets-now.ts` (`topCoins`) |
| 6.4 GCC | `lib/providers/gcc.ts`: the GCC index provider interface, selected by `GCC_PROVIDER` ("none" by default). With no licensed feed, nothing is fetched and the tab reads "GCC index data coming soon". The EOD job writes a configured provider's levels where the GCC rows already read them | `lib/providers/gcc.ts`, `lib/jobs/tasks.ts` |
| 6.5 | The nightly history fill no longer stalls: a symbol whose five-year fetch was tried rests 7 days (KV `history:full-tried:<sym>`), so the next symbols get the slots. Evidence (read-only report, 10 Dec): 27 of 69 equities had 5 years stored; the other 42 had none because the same 12 (LLY, AVGO, ORCL, CRM, QCOM, ANT, MS, MA, BLK, HD, MCD, PG) returned nothing every night | `lib/jobs/tasks.ts` (`planHistoryRefresh`), `scripts/m2-data-status.ts`, `.github/workflows/m2-data-status.yml` |
| — | A Markets tab whose rows are all hidden says "No current prices on this tab." instead of showing a blank panel | `MarketsNowTabs.tsx` |

The new funds (ONEQ, EWQ, FEZ, ASHR, EWY, SLV, CPER) join the quotes rotation only with the flag on; SOFR and VIX join the macro job only with the flag on. `content/markets-now.ts` is unchanged: the fill is an overlay (`marketsNowTabs()`).

### Restored (were hidden under `NEXT_PUBLIC_FLAG_M2_WS1`)

Nasdaq Composite, VIX, CAC 40 (now "France"), Euro Stoxx 50, Shanghai Composite (now "China A-shares"), KOSPI (now "South Korea"), silver and copper now have sources. Each shows once its first value is stored.

### Hidden

Nothing new hidden.

## Workstream 3 — data truth layer, part 2 (same flag, `NEXT_PUBLIC_FLAG_M2_WS3`)

| Spec | Change | Where |
|---|---|---|
| 6.1 | One quote shape (`M2Quote`: symbol, name, value, change, changePct, currency, provider, asOfUtc, exchangeTz, state, delayMinutes, proxyOf) built from every source kind: stored quote, FRED series, ECB fixing, official peg, licensed Gulf index. States: live, delayed, prior_close, eod, fixing, peg | `lib/market/quote-shape.ts` |
| 6.2 | A compact stamp from that shape, always with the year: "Prior close · Finnhub · 9 Dec 2026" (a close dated in its own market), "Delayed 15 min · Finnhub · 10 Dec 2026, 17:58 Doha", "Official peg · Qatar Central Bank" | same (`quoteStamp`) |
| 6.7 | The market strip under the header (sticky, as the tape was): S&P 500, Nasdaq 100, Dow, UK, Germany, Japan, Brent, WTI, gold, Bitcoin, US 10-yr, EUR/USD, USD/QAR — fixed order, no marquee, scrolls sideways on a phone, each value with its state and provider. The FTSE 100, DAX and Nikkei 225 levels have no free source, so those three markets are shown via their MSCI country funds and named by country. A market with no current value is left out | `content/market-strip.ts`, `components/market/MarketStrip.tsx`, `TickerTape.tsx` |
| 6.8 | "QAR at 3.64 peg" beside the currency switch (wide screens), at the start of the strip, and under Markets Now when QAR is chosen | `CurrencyToggle.tsx`, `MarketStrip.tsx`, `MarketsNow.tsx` |
| 6.6 | Quote page charts offer only ranges with stored bars (1D/5D need intraday bars; a daily range needs history over 80% of its span). With none, the chart says "Price history for this instrument is coming soon." | `lib/market/ranges.ts`, `PriceChart.tsx`, quote page |

Screenshots (sample data): `docs/mizaan2/ws3/strip-desktop.jpg`, `docs/mizaan2/ws3/strip-mobile-qar.jpg`.

Not changed: the moving tape (`TickerTape`) and the index board stay as they are with the flag off; other widgets keep their own formatting and move to `M2Quote` as they are touched.

### Hidden (restored by unsetting `NEXT_PUBLIC_FLAG_M2_WS3`)

| Element | Reason |
|---|---|
| The moving market tape (replaced by the fixed strip) | 6.7: a fixed thirteen-market strip with a state on every value |
| Market strip entries with no current stored value | Never a placeholder number; each returns when its value is stored |
| Chart range buttons with no stored bars | 6.6 |

## Workstream 4 — imagery (flag `NEXT_PUBLIC_FLAG_M2_WS4`)

Rollback: unset `NEXT_PUBLIC_FLAG_M2_WS4` in Vercel and redeploy.

| Spec | Change | Where |
|---|---|---|
| 7.1 | Image resolver, a read-time layer over the stored covers (the cover job and its searches are unchanged). (1) CHART: a market or company story whose headline names its first linked instrument, with ≥ 6 weeks of stored daily closes, gets that instrument's price chart, story date marked. (2) PHOTO: a stored licensed photo only where it matches — a Gulf story's place photo or a non-finance section's photo. Other finance stories got their photo from a generic search (trading screens, anonymous skylines) and no longer show it. (3) ART: the drawn section cover | `lib/news/image-resolver.ts`, `lib/news/read.ts` (`withResolvedImages`) |
| 7.1 | `/api/chart-image`: six months of stored closes (cache → Postgres, never a vendor), the story's date marked, section colour, wordmark and source; 1200 × 675 with everything inside the centre 900 px so a 4:3 crop keeps it; 404 with nothing stored; cached at the CDN for an hour | `app/api/chart-image/route.tsx`, `lib/og/chart-image.ts` |
| 7.2 | Alt text on every cover: the chart's instrument and date, "Illustrative photo (section): headline", or "section illustration: headline". The cover is one named image (the WS1 hero alt sat inside `aria-hidden` and was never read; fixed). Credits kept; a chart's caption says it is drawn by Mizaan from stored closes | `CoverArt.tsx`, `StoryCard.tsx`, story page |
| 7.3 | Crops: story hero 16:9 (was 16:6), lead card 16:9, cards 4:3, thumbnails 1:1. Every cover sits in a fixed-ratio box (no layout shift) over a section-tint wash that shows while it loads | `StoryCard.tsx`, story page |
| 7.4 | Share cards take the story's section colour (kicker and a rule); `max-image-preview:large` on every page | `app/api/og/route.tsx`, `lib/seo.ts`, `app/layout.tsx` |

Not done, with the reason:
- `next/image` (AVIF/WebP, blur placeholders) is not used: on Vercel Hobby every optimised source image counts against a monthly image-optimisation allowance, and Pexels already serves sized copies (`srcset`). Switching needs the owner's decision on that usage.
- The banned-photo list (`BANNED_PHOTO_TERMS`) checks photo descriptions; stored covers carry none, so for them the section rule above decides.

Screenshots (sample data): `docs/mizaan2/ws4/markets-cards.jpg`, `docs/mizaan2/ws4/story-hero-chart.jpg`, `docs/mizaan2/ws4/story-hero-art.jpg`, `docs/mizaan2/ws4/chart-aapl.png`.

### Hidden (restored by unsetting `NEXT_PUBLIC_FLAG_M2_WS4`)

| Element | Reason |
|---|---|
| ~~Generic stock photos on finance stories outside the Gulf (from searches such as "stock market trading", "business finance city", and the section filler pools)~~ | 7.1: no image is better than a wrong image; the drawn section cover shows instead. **Restored 2026-12-16 at the owner's request:** the large drawn "Economy" / "Markets" covers read as broken on the homepage. These stories keep their stored photo again (`kind: "stock"`); a chart, and a topic-matched photo where one exists, still win over it. |
| The photo scrim and section label over a chart image | The chart carries its own title and source |

## Workstream 6 — design system (flags `NEXT_PUBLIC_FLAG_M2_WS6` and `NEXT_PUBLIC_FLAG_M2_PRO`)

Rollback: unset the flag in Vercel and redeploy. The current brand, logo and palette stay the default; the Pro theme is a proposal for the owner's approval.

| Spec | Change | Where | Flag |
|---|---|---|---|
| 9.4 | Homepage order: market strip (layout) → lead story (with its chart, WS4) → Top stories → Markets now → Wall Street → Mizaan Edge (the Original first) → GCC desk (Qatar, UAE, Saudi Arabia, rest of the region) → Global desk (global and sector rails) → Deals → Calendar and Trending → Sports → Morning Brief. Every block is the same component as before, only reordered | `components/home/HomeV2.tsx` | M2_WS6 |
| 9.5 | A time and a source count on every card: compact cards, "Also from the region" rows and Trending gain them (standard and lead cards had them) | `StoryCard.tsx`, `HomeV2.tsx` | M2_WS6 |
| 9.6 | WCAG 2.2 AA: notes set in `--ink-4` (2.4:1) use `--ink-3` (≥ 4.6:1); "/100" in the importance score at full colour; links inside running text underlined; a visible focus ring. Lighthouse accessibility 100 on home, story and quote (sample data, mobile) | `app/globals.css`, `SignalScore.tsx`, `app/layout.tsx` | M2_WS6 |
| 9.1–9.3 | "Mizaan Pro" theme proposal: neutral greys instead of the warm cream (light and dark), story headlines in the serif, headline scale 32 / 24 / 18 px, meta 13 px (article body already 17 px). Brand, accents, gain/loss colours and the colour-blind mode unchanged | `app/globals.css` (`[data-pro="1"]`), `story-title` class on headlines | M2_PRO |
| — | The 16:9 story hero (WS4) is capped at 880 px wide on desktop, so the headline stays above the fold | story page | M2_WS4 |

Screenshots, current vs Pro, light and dark (sample data): `docs/mizaan2/ws6/{current,pro}-{markets,story}-{light,dark}.jpg`.

9.7 (performance): with sample data, mobile Lighthouse here gives 79–82 performance, LCP 4.6–4.9 s, CLS 0, TBT 98–245 ms. The largest element is the "Demo mode" banner, so these numbers do not describe production; a measurement needs a preview deployment with live data and the flags set.

### Hidden

Nothing hidden. Nothing removed.

## Workstream 5 — analytical depth, part 1: quote pages (flag `NEXT_PUBLIC_FLAG_M2_WS5`)

Rollback: unset `NEXT_PUBLIC_FLAG_M2_WS5` in Vercel and redeploy.

| Spec | Change | Where |
|---|---|---|
| 8.1 key stats | "52-week range" from stored daily closes joins open, high, low, previous close, volume and market cap | quote page |
| 8.1 fundamentals | Five years of annual revenue, gross / operating / net margin, net income and diluted EPS from the company's own SEC filings (XBRL company facts; free, no key, the SEC's User-Agent rule followed, robots.txt checked). Fetched only by the EOD job, 8 companies a night in turn, kept in KV for 35 days and refreshed after 30; the page reads the stored copy. US-GAAP filers only (foreign filers using IFRS show nothing) | `lib/providers/sec-xbrl.ts`, `lib/jobs/tasks.ts`, `components/market/SecFinancials.tsx` |
| 8.1 peers | Five equities from the same sector, closest stored market value first, with price and move | `lib/market/peers.ts`, quote page |
| 8.1 news | Entity-matched coverage (existing "Related coverage", tickers confirmed by the WS1 guard) | quote page |
| 8.1 "What moved it" | COMPUTED, not AI: the stored move in one sentence with its numbers, and the coverage that named the company within 48 hours of it. It lists reports and does not claim a cause. An AI-written version needs more Groq capacity than the free tier the owner chose | `lib/market/what-moved.ts`, quote page |

Evidence: unit tests for the SEC parser, peers and "What moved it"; browser test on `/quote/AAPL`; a read-only probe of live SEC data in `.github/workflows/m2-data-status.yml` (`scripts/m2-sec-probe.ts`).

### Hidden

Nothing hidden. Nothing removed.

## Workstream 5 — part 2: economic calendar (same flag, `NEXT_PUBLIC_FLAG_M2_WS5`)

| Spec | Change | Where |
|---|---|---|
| 8.5 | Official release and rate-decision dates from the agencies' own schedules: BLS (iCalendar), BEA (release schedule), Federal Reserve (FOMC calendar; the decision day at 2:00 pm New York, "and economic projections" where the Fed marks it) and ECB (monetary-policy decision days at 14:15 Frankfurt). Free, no keys, robots.txt checked. Fetched by the EOD job, the next 90 days kept in KV (the last good list survives a failed night) | `lib/providers/release-calendar.ts`, `lib/jobs/tasks.ts` |
| 8.5 | "Economic releases · next 7 days" on `/data/calendar` and in the homepage Calendar block, grouped by Doha date, each with the agency's own time and Doha time and a link to the agency's schedule | `components/data/ReleaseList.tsx`, `app/data/calendar/page.tsx`, `HomeV2.tsx` |

Evidence: parser tests written from the live formats (`lib/providers/release-calendar.test.ts`); the read-only probe on the runner, 10 Dec 2026: BLS 313 events parsed, FOMC 57, ECB 18, BEA 4; the next 14 days included the ECB decision on 17 Dec, the PPI on 15 Dec and the GDP third estimate on 23 Dec.

Not included, with the reason:
- Actual / forecast / prior values: forecasts need a licensed consensus feed; actual and prior values for the main series are on `/data/economy` (FRED).
- Gulf agencies (Qatar PSA, Saudi GASTAT, UAE central bank): no machine-readable release calendar found; the page says so.

Finnhub earnings and IPO calendars are unchanged.

## Workstream 5 — part 3: briefings in full and screener additions (same flag, `NEXT_PUBLIC_FLAG_M2_WS5`)

| Spec | Change | Where |
|---|---|---|
| 8.7 | Morning Brief (`/briefing/<date>` and the latest on `/briefing`): the top five in full — rank, section, sources, time, the source's line and the opening paragraph of the story's AI summary (through the WS1 validator, labelled "AI-written summary"), then the rest by headline. Markets as a table, each value with its source and time | `lib/briefing-body.ts`, `components/news/BriefEntries.tsx`, `components/news/BriefMarketTable.tsx`, briefing pages |
| 8.7 | Evening Wrap and Weekly Outlook: the same entries WITHOUT AI text (owner decision 2026-11-30: these pages are stored data only). The Outlook lists the week's official release dates (WS5 part 2) where it used to say there was no calendar | `app/briefing/evening/page.tsx`, `app/briefing/outlook/page.tsx` |
| 8.6 | Screener: a "52-wk position" column (where the price sits between its 52-week low and high, from stored daily bars in one query; "—" without a year of history) | `lib/db/queries/candles.ts` (`candleRanges`), `lib/market/screener-extra.ts`, `ScreenerTable.tsx` |
| 8.6 | "Download this view as CSV": every row matching the current filters, each price with its source and time (`/markets/screener/export.csv`). The master prompt makes this a Pro feature; it is open behind the flag until accounts exist (WS7) | `app/markets/screener/export.csv/route.ts` |

Already present before this change: sector, region, size, P/E and dividend-yield filters (v3, `dataV3`).

Not in this change: the Sharia-compliance screen. Its AAOIFI-style method must be published on `/methodology` and approved by the owner first; the SEC filings now stored (WS5 part 1) carry the debt, cash and receivables figures it needs.

Hidden (restored by unsetting the flag): the plain story lists on these pages where the full entries replace them, and the Morning Brief's plain market list where the table replaces it. Both stay in the page (`hidden`), unchanged.

## Workstream 5 — part 4: Ask Mizaan (UI only) and the Sharia method draft

| Spec | Change | Where | Flag |
|---|---|---|---|
| 8.4 | "Ask Mizaan" box on quote and story pages. No model is called (owner decision: UI only until design and cost are approved; CLAUDE.md: no model on page render). A question is answered with the Mizaan stories that match it, each linked; personal investment advice and price forecasts are refused before anything else; 5 questions a day per visitor, counted in KV by a salted hash of the address (the address is never stored) | `lib/ask/ask.ts`, `app/api/ask/route.ts`, `components/ask/AskMizaan.tsx`, quote and story pages | `NEXT_PUBLIC_FLAG_M2_ASK` |
| 8.6 | Sharia screen: the method written for the owner's approval (AAOIFI Standard No. 21 ratios on SEC-filed figures, with the open decisions listed). Not published or built | `docs/mizaan2/SHARIA-SCREEN-METHOD.md` | — |

Not done: AI-written answers (need the owner's approval of design and cost) and the Pro allowance of 30 questions a day (needs accounts, WS7).

## Workstream 7 — part 1: plans, paywall, ad and sponsor slots, analytics (flag `NEXT_PUBLIC_FLAG_M2_WS7`)

Rollback: unset `NEXT_PUBLIC_FLAG_M2_WS7` (and `NEXT_PUBLIC_ADS_MODE`) in Vercel and redeploy. All of this stays off until launch.

| Spec | Change | Where |
|---|---|---|
| 10.3 | Plans free / pro / proplus / institutional and one `can(viewer, feature)` check. Until accounts exist every reader is on Free. Paid prices are null — the owner sets them; `/pricing` shows "Price to be announced" and nothing can be bought | `content/plans.ts`, `lib/monetise/entitlements.ts`, `app/pricing/page.tsx` |
| 10.3 | `Paywall`: the feature for a plan that has it, otherwise a short note linking to `/pricing`. First use: the screener CSV (WS5) becomes a Pro feature (the export route returns 403 for Free) | `components/monetise/Paywall.tsx`, screener |
| 10.5 | Ad slot registry (header leaderboard, in-feed after the third story, article, quote rail) with fixed sizes (no layout shift), an "Advertisement" label, hidden for plans without ads, never in Breaking, data tables or the market strip. No ad network: with `NEXT_PUBLIC_ADS_MODE=placeholder` (staging) a slot shows a labelled empty box; otherwise nothing renders | `content/ad-slots.ts`, `components/monetise/AdSlot.tsx`, layout, `Wire.tsx`, story and quote pages |
| 10.6 | Sponsor slots: "Markets presented by" on the market strip and a newsletter presenting sponsor, both null until a deal is signed (never a placeholder sponsor) | `content/sponsors.ts`, `MarketStrip.tsx` |
| 10.7 | First-party analytics: the master prompt's 12 events, counted per day on Mizaan's own server (`/api/events`, KV totals only — no address, identifier or profile). Nothing is sent until the reader answers the consent banner "Allow counts". Wired now: page_view, article_read_50/90, quote_view, chart_range_change, watchlist_add, newsletter_signup, paywall_view; account_create, alert_create, checkout_start and subscribe arrive with WS7 parts 2–3. The privacy page describes the counts when the flag is on; it still has no third-party analytics | `lib/analytics/events.ts`, `app/api/events/route.ts`, `components/monetise/Analytics.tsx`, `TrackOnView.tsx`, privacy page |

Not used: the reserved `NEXT_PUBLIC_GA_ID` / `NEXT_PUBLIC_CLARITY_ID`. Adding a third-party analytics tool would contradict the privacy page and needs the owner's decision.

## Workstream 7 — part 2: accounts, saved watchlists, email alerts (flag `NEXT_PUBLIC_FLAG_M2_ACCOUNTS`)

Rollback: unset `NEXT_PUBLIC_FLAG_M2_ACCOUNTS` in Vercel and redeploy; leave repo variable `ALERTS_ENABLED` unset (the hourly alerts workflow then never runs). Database change: migration `0016_accounts` adds three new tables (`users`, `watchlist_items`, `alerts`); nothing existing is altered.

| Spec | Change | Where |
|---|---|---|
| 10.1 | Sign in or sign up by an emailed link (Resend, already used by the newsletter). No password. A link works once, for 15 minutes; the reply never reveals whether an address has an account; at most 5 links per address and 10 per network address an hour. The session is a signed, HttpOnly cookie (30 days) using `ACCOUNTS_SECRET` (or `CRON_SECRET`); with neither set, accounts are unavailable — there is no built-in fallback secret | `lib/account/tokens.ts`, `lib/account/session.ts`, `app/api/account/{login,verify,logout}`, `lib/providers/email.ts` |
| 10.1 | "Sign in with Google": an adapter that appears only when `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` are set (a free Google OAuth client the owner creates) | `lib/providers/google-oauth.ts`, `app/api/account/google/*` |
| 10.1 | `/account`: plan, sign out, newsletter choices (Morning Brief is sent today; Evening Wrap, Weekly Outlook, GCC Daily and Deals Weekly are saved and marked "starts at launch"). Not indexed | `app/account/page.tsx`, `components/account/AccountForms.tsx`, `content/account.ts` |
| 10.2 | Saved watchlist: Free has one list of 10 symbols, paid plans up to 20 lists of 200; checked through `can()`. The browser-only list on `/my` stays as it is; `/account` offers to add its symbols, and `/my` links to `/account` | `lib/account/limits.ts`, `app/api/account/watchlist`, `app/my/page.tsx` |
| 10.2 | Email alerts: a daily price move of 2/3/5/10% or more, a new story on a company or topic page, a new SEC filing for a symbol. Checked by `/api/cron/alerts` from stored data only (no vendor call), one email per reader per run, each event sent once; each price carries its source and time; every email says "Information only, not investment advice". Free keeps 3 alerts, paid plans 100 | `lib/account/alerts.ts`, `lib/jobs/alerts.ts`, `app/api/cron/alerts`, `.github/workflows/alerts.yml` (hourly, only when `ALERTS_ENABLED=true`) |
| 10.3 | Plans now come from the account: the screener CSV and Ask Mizaan use the signed-in reader's plan (Pro: CSV export, 30 questions a day) | `app/markets/screener/*`, `app/api/ask/route.ts`, `lib/ask/ask.ts` |
| 10.7 | `account_create` and `alert_create` events (with consent); `watchlist_add` also from `/account` | `app/account/page.tsx`, `AccountForms.tsx` |

Changed copy (behind WS7, for the owner): `/pricing` Free now lists "Up to 3 email alerts"; Pro lists "Up to 100 price, news and filing alerts by email".

Demo build only (`DEMO_MODE=1`): an in-memory account store and an email outbox (`/api/account/dev-outbox`) so the sign-up → watchlist → alert email test runs without a database or Resend. Both are unreachable in production (404).

Not done: web push alerts (needs a push library and VAPID keys); ads hidden for paid plans (the ad slots sit on cached pages, so the plan check must move to the browser — WS7 part 3).

Nothing hidden or removed.

## Workstream 7 — part 3: payment adapters, ads hidden for paid plans (flag `NEXT_PUBLIC_FLAG_M2_PAYMENTS`)

Rollback: unset `NEXT_PUBLIC_FLAG_M2_PAYMENTS` in Vercel and redeploy. Nothing can be charged today: no provider key is set, no plan has a price (`content/plans.ts`), and both providers are paid services that need the owner's approval with their cost first. Database change: migration `0017_billing` adds three nullable columns to `users` (`plan_until`, `plan_source`, `billing_ref`); nothing existing is altered.

| Spec | Change | Where |
|---|---|---|
| 10.4 | Payments adapter. MyFatoorah takes a reader paying in QAR (GCC cards); Stripe takes the rest; each only when configured. `/pricing` shows "Subscribe to …" only for a plan with a price, with accounts on and a provider configured; otherwise it still says "Subscriptions open soon." | `lib/payments/choose.ts`, `app/api/payments/checkout`, `components/monetise/SubscribeButton.tsx`, `app/pricing/page.tsx` |
| 10.4 | Stripe: Checkout for a monthly subscription (REST, no SDK). The plan is set only by Stripe's signed webhook (signature and 5-minute age checked): bought or active → the plan; cancelled, unpaid or deleted → Free | `lib/providers/stripe.ts`, `app/api/payments/stripe/webhook` |
| 10.4 | MyFatoorah: an invoice for one month, in QAR at the 3.64 peg or USD. The callback is confirmed by asking MyFatoorah for the payment's status (the query string is never trusted); a paid invoice sets the plan until one month later, once per invoice | `lib/providers/myfatoorah.ts`, `app/api/payments/myfatoorah/callback` |
| 10.3 | A paid plan past its end date reads as Free everywhere (`effectivePlan`). `/account` shows the end date and "Welcome to Pro." after an upgrade | `lib/account/types.ts`, both account stores, `app/account/page.tsx` |
| 10.5 | Ads hidden for paid plans on cached pages: sign-in and `/account` set a `mi_noads` hint cookie; the layout marks the page and CSS hides every ad slot. The hint only hides ads (a forged value grants nothing) | `lib/account/session.ts`, `components/account/PlanHint.tsx`, `app/layout.tsx`, `app/globals.css` |
| 10.7 | `checkout_start` (Subscribe pressed) and `subscribe` (upgrade confirmed) events, with consent | `SubscribeButton.tsx`, `app/account/page.tsx` |

Nothing hidden or removed.

## Workstream 8: SEO, reliability and QA (flag `NEXT_PUBLIC_FLAG_M2_WS8`)

Rollback: unset `NEXT_PUBLIC_FLAG_M2_WS8` and redeploy; leave repo variable `UPTIME_ENABLED` unset. Database change: migration `0018_job_runs_index` adds one index on `job_runs (job, id)`; nothing existing is altered.

| Spec (§11) | Status | Where |
|---|---|---|
| Data-job monitoring: alert when any feed is older than 2× its schedule | New. Every scheduled job (ingest, cluster, quotes, macro, eod, briefing; reader alerts once switched on) is checked against twice its schedule from `job_runs`; the owner is emailed at once, again every 6 hours or when another job falls behind, and once on recovery. Runs inside the existing 5-minute stale-data check, same inbox | `content/job-schedules.ts`, `lib/monitor/*`, `app/api/cron/health-alert/route.ts` |
| Uptime monitoring | New. Every 10 minutes (when `UPTIME_ENABLED=true`): `/`, `/news`, `/markets`, `/api/health`, three tries each; a failure fails the run, and GitHub notifies the owner | `.github/workflows/uptime.yml` |
| NewsArticle and Organization schema; news sitemap; canonical URLs; Google News readiness | Already in place (v3 `seoV3`, Phase 6 SEO); now asserted by a browser test | `e2e/m2/ws8.spec.ts` |
| Clean slugs | Slugs are lower-case words joined by hyphens plus a 6-character id, at most 8 words, cut at a word boundary (never mid-word); asserted by test. Not lengthened: the slug is the story's permanent URL and part of the frozen pipeline | `lib/curation/pipeline.ts` (unchanged) |
| Build fails on internal strings in public HTML | Already in place (WS1, `e2e/m2/ws1.spec.ts`: "data job", "does not have yet", TODO, lorem, undefined, NaN, stray backtick) | — |
| Unit tests: materiality, labels, ticker matcher, clustering, timestamp formatter, contradiction check, QAR conversion | Already in place (`lib/news/materiality`, `labels`, `ticker-guard`, `contradiction`, `lib/curation/pipeline` + `cluster-chaining`, `lib/market/quote-shape`, `lib/currency/convert`) | — |
| Playwright smoke: home, markets, article, quote, screener, analysis, briefing, pricing | Already covered by WS1–WS7; now also one smoke test that loads each (and /account) and checks a single h1 | `e2e/m2/ws8.spec.ts` |

Nothing hidden or removed.

## Usage counts on their own setting (flag `NEXT_PUBLIC_FLAG_M2_ANALYTICS`)

Owner decision, 2026-12-11: no Pro plan, paywall or payments for now — traffic first. The consent banner and first-party usage counts (§10.7) can now be switched on alone with `NEXT_PUBLIC_FLAG_M2_ANALYTICS=1`, without WS7's `/pricing`, paywall (the screener CSV stays open to everyone) or ad slots. `NEXT_PUBLIC_FLAG_M2_WS7` still includes the counts, so nothing changes for it. Rollback: unset the flag and redeploy.

Where: `lib/flags.ts` (`m2Analytics`), `lib/analytics/events.ts`, `app/api/events/route.ts`, `app/layout.tsx`, `app/privacy/page.tsx`, `app/newsletter/page.tsx`. Nothing hidden or removed.

## Repo switch file (owner decision, 2026-12-14)

The `NEXT_PUBLIC_FLAG_*` variables set in Vercel did not reach production builds (`/api/health` showed `"flags":[]` after three redeploys). Settings can now be switched on in `content/flags.ts`: a `true` line is on in every build, whatever the environment says; removing it falls back to the environment variable. Changing the file is a PR the owner merges.

On in this change (the owner's 2026-12-11 rollout): WS1–WS6, WS8 and the usage counts. Off: WS7 (plans, paywall, ads), payments, accounts, the Pro theme, Ask Mizaan, and the new `frontPageV2` homepage (feat/front-page-v2).

With the counts on, the consent banner sat over the phone tab bar and blocked it until answered; it now sits above the bar on phones (`components/monetise/Analytics.tsx`). The smoke test's date check accepts the WS1 date format with the year.

Unit tests and test builds that check a setting both ways set `NEXT_PUBLIC_FLAGS_IGNORE_REPO=1` (vitest does); never set it in production.
