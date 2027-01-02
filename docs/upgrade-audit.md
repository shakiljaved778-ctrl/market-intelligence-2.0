# Upgrade audit — news quality, images, monetization (2 Jan 2027)

Read-only audit for the owner's brief of 2 January 2027. Nothing in the site,
the database or the pipeline was changed. Production data was read on GitHub's
runner by `scripts/upgrade-audit.ts` (probe branch `audit/upgrade-2027-01`,
never merged) at about 06:30 UTC on 2 January (09:30 Doha). The job log is the
evidence for every number below.

**What could not be checked from here:** this session cannot reach publisher
or provider websites, and a second terms check through GitHub's runner was not
permitted. Every licence row marked "not read" still needs its official page
read before Workstream C goes live.

## 1. Section 3 of the brief: confirmed or corrected

| # | Brief's finding | Result | Cause in code |
|---|---|---|---|
| 3.1 | Lead RxWellness (20), France car sales (19), Qatar visitors (20) | **Confirmed.** The 08:36 Doha replay gives exactly these three, scored 19/19/19 | See 3.2 |
| 3.1 | Market-moving stories absent | **Partly corrected.** Some were ingested but ranked far down; others never arrived (table 2) | Source mix + score |
| 3.2.1 | Wire dominated by NASA, RBI, QNA, small SEC filings, press releases | **Confirmed.** 7-day items: The Conversation 67, RBI 47, BBC 32, QNA world economy 31, PR Newswire M&A 27, SEC registrations 24, NASA 23. Of the 30 highest-scored stories of the last 48 h: 11 RBI, 4 NASA, 5 QNA sport | `content/sources.yaml` |
| 3.2.2 | Official bulletins score too well | **Confirmed.** `lib/curation/rank.ts`: tier 0.20 with regulator/primary = 1.0, plus 0.15 for any primary source. A lone RBI or NASA item gets 35 of the 60 non-source points; a lone wire story gets 14 | `rank.ts` |
| 3.2.3 | Decay too fast, no traction signal | **Confirmed.** One 18-hour half-life for every story (`RECENCY_HALF_LIFE_H = 18`), floor 0.18. Nothing measures coverage growth | `rank.ts` |
| 3.2.4 | No minimum bar | **Confirmed.** The homepage fills from whatever exists; 7-day replay shows leads scored 5–25 | `lib/news/home-v2.ts` |
| 3.2.5 | FOMC minutes page about gold | **Confirmed, cause found.** Two stories carry the FOMC minutes title. One holds the real Fed release. The other's only member is QNA's "Gold Holds Steady as Markets Await Fed Minutes": the cluster kept the Fed headline after the Fed item moved to its own cluster, so title and content no longer match | cluster job re-clustering; no title/member check |
| 3.2.6 | QNBK named as the instrument in the gold story | **Confirmed.** Tickers `QNBK` on "Gold Price in Qatari Market Falls by 1.91%". The text says the price came "according to figures released by Qatar National Bank" — QNB is the data provider. `content/tickers.yaml` maps any "QNB" mention to QNBK | ticker tagging |
| 3.2.7 | Pudu twice, once in German | **Worse than reported: four copies** (English, French, German, Spanish), all in Venture Capital. The English-only filter passes all three translations: its word lists need two foreign function words, and these headlines hold one or none | `lib/curation/language.ts` |
| 3.2.8 | Horse racing and basketball as related stories | **Confirmed.** The gold story's related list: GCAT horses, basketball classification, Qatar visitors, Sovereign Gold Bond. Cause: a shared country entity ("Qatar") counts as the strongest relation | `lib/news/related.ts` |
| 3.3.1 | Pale covers on top stories | Consistent with data: 48 of the latest 200 stories have no photo and show drawn art | `CoverArt.tsx` |
| 3.3.2 | Light wash over photos | **Confirmed in code.** The scrim is `--canvas` at 22% top / 82% bottom; in light theme `--canvas` is cream, so the bottom of every photo fades to cream | `components/news/CoverArt.tsx:362` |
| 3.3.3 | Blank boxes while loading | Consistent with code: photos use native `loading="lazy"` with no placeholder colour or blur under them | `CoverArt.tsx:327` |
| 3.3.4 | Baseball photos on horse, handball and football stories | **Confirmed in code.** Every sports story searches Pexels for the same phrase, "stadium sport action" | `lib/news/cover-query.ts:12` |
| 3.3 | Permanent load failures | **Not reproduced.** All 152 photo URLs on the latest 200 stories returned an image (HTTP 200/206, image content type). All are hotlinked from images.pexels.com; none are stored by us | — |

**New defects found**

1. `sources.last_fetched_at` is never written, so the registry cannot say when a feed last worked (every row reads "never").
2. A CFTC press item titled only "Test" reached the wire and the 27 Dec replay's Top stories.
3. The replay's "mix" layer leaves places empty on most days because there are not enough qualifying Gulf and global stories — the 7-day replays show 2–5 Top stories, not 5–6.

## 2. Were the market's stories of 31 Dec – 1 Jan ingested?

| Story leading elsewhere | In our database? | Best score reached |
|---|---|---|
| US stocks' final session / S&P 500 year | Partly: QNA "US Stocks Close Lower" (30 Dec session), "US Stocks Open Lower" | 11 |
| Oil and yields on Iran strike fears | Yes: QNA "Oil Rises by 4 Percent Amid Reports of Potential New US Strikes on Iran" (31 Dec) | low (one source) |
| Dollar highest since March 2025, Fed hikes | Yes: QNA "Dollar Near 22-Month High Before Fed Minutes" (30 Dec) | low |
| US tariffs on Canadian cars to 35% | Yes: BBC "Trump raises US auto tariffs on Canada in trade war escalation" (31 Dec 23:49) | hidden: BBC is headline-only, so it cannot show on its own |
| 15% tariff on refined metal; copper | **No** | — |
| China growth 4.6% | **No** | — |
| US chip limits on China | **No** | — |
| Fed December minutes | Yes: the Fed's own release (30 Dec 19:00) — but see 3.2.5 | low |
| Week ahead: jobs report | **No** | — |

So the brief's diagnosis is right on both counts: four of the nine stories never
reached us (source mix), and the five that did were scored below bulletins and
sports (formula inputs).

## 3. A1 — feed registry (last 7 days)

75 sources configured. Items in the last 7 days (all clustered):

| Source | Region | Tier | 7-day items | Reached Top stories (7 replays) | Proposed |
|---|---|---|---|---|---|
| the-conversation | Global | outlet | 67 | 0 | keep; demote from front page (analysis, not news) |
| rbi-press | India | primary | 47 | 1 | demote: routine notices never front page |
| bbc-business | Global | outlet | 32 | 0 | keep; fix: headline-only stories need a corroborating source to show |
| qna-economy-international | Global | wire | 31 | 6 | keep (only source carrying market closes today) |
| prnewswire-mergers | Global | wire | 27 | 4 | keep; gate by deal size |
| sec-edgar-registrations | US | primary | 24 | 3 | keep; demote shells and micro-caps |
| nasa-news | US | primary | 23 | 0 (but 4 of top 30 wire) | remove from front page |
| qna-economy-local | Qatar | wire | 23 | 12 | keep (GCC backbone) |
| qna-sport-local / -international | Qatar | wire | 25 | 0 | keep in Sports only |
| prnewswire-venture | Global | wire | 13 | 1 | keep; fix language filter |
| sec-edgar-8k | US | primary | 12 | 3 | keep; restrict to large companies for front page |
| prnewswire-financial | Global | wire | 6 | 3 | keep (headline only, per owner rule) |
| crunchbase-news | Global | outlet | 3 | 0 | keep |
| fed-press, boe-news, cbo, cfpb, fred-blog, sec-424b4 | US/UK | primary | 1–2 each | 0–1 | keep; central-bank decisions must pass the gate |
| ecb-press, bls-news, boc, snb, rbnz, bis, fed-speeches, ftc, sec-press… (28 more) | various | primary/regulator | **0** (holiday week) | 0 | fix: confirm they still parse once releases resume |
| cnbc-*, npr, techcrunch, treasury-press, qse-disclosures, the-national, saudi-gazette, worldbank (10) | various | — | inactive | — | decide per licence (section 5) |

Full per-feed table in the job log; "last successful fetch" is unavailable (defect 1).

## 4. A2 — candidate feeds tested (runner, 2 Jan)

| Feed | Result | Note |
|---|---|---|
| MarketWatch top stories (Dow Jones) | **Works**, 10 items, newest 2 Jan 02:26 ("Oil jumps … as U.S. and Israel launch new strikes") | terms not read |
| FT markets RSS | **Works**, 25 items, newest 1 Jan | terms not read |
| CNBC markets RSS | **Works**, 30 items, newest 1 Jan | added 18 Dec, inactive: terms unconfirmed |
| Economic Times markets RSS | **Works**, 50 items | India-centric; terms not read |
| WSJ markets RSS | Dead: newest item January 2025 | — |
| Financial Express market feed | Returns no items | needs the right feed URL |
| Fed press (all) | Works, 20 items | already ingested as `fed-press` |
| White House news | Works, 30 items | policy; use for tariffs/sanctions only |
| BEA | Works, 52 items | — |
| EIA Today in Energy | Works, 23 items | — |
| BoJ what's new | Works, 45 items | mostly statistics notices |
| BLS latest | 1 item | use the release calendar we already store |
| US Treasury, USTR, IMF RSS | 404 at the URLs tried | need current feed URLs |
| OPEC press | 403 | blocked; do not bypass |
| Nasdaq markets RSS | timed out | — |
| GDELT DOC API | connection failed from the runner | must be retried; terms not read |

Exchanges (NYSE, LSE, JPX, HKEX, SGX, NSE/BSE, QSE, Tadawul, ADX, DFM) were not
probed in this pass; QSE disclosures and the Gulf outlets were probed earlier
and are inactive pending terms.

## 5. C0 — licence table (what could be verified)

| Provider | Used for | Commercial public display? | Evidence |
|---|---|---|---|
| **Finnhub** | live quotes, calendars | **No, not without written approval.** | finnhub.io/terms-of-service: "All plan listed on Finnhub website is strictly for personal use unless explicitly stated otherwise. Personal plan can't be used by any business even internally without a written approval." and "You hereby agree to not redistribute or share access to data or derived results from the data obtained from Finnhub with anyone or any 3rd party without written approval from Finnhub." |
| **EODHD** | fallback | **No on free/personal plans.** | eodhd.com terms: non-professional users may use data "for private, non-commercial purposes"; "displaying, or granting access to the Information" is listed as not permitted; commercial use needs a commercial plan |
| **Polygon (now Massive)** | fallback | **No** (checked 20 Dec) | personal, non-commercial use only; business plan $2,499/month |
| **FRED API** | macro series | Allowed with conditions | must show a link to the FRED API Terms and bind users to them; third-party series (e.g. S&P, some ICE) need the owner's permission — we already avoid the S&P/Dow series |
| FMP | price history | not read (403) | — |
| Alpha Vantage | fallback | not read (page gave no text) | — |
| CoinGecko | crypto | not read (403); footer credit already shown | — |
| Frankfurter | ECB FX | not read (FAQ rendered client-side) | — |
| Pexels | photos | not read (403) | storing our own copies (B2) depends on it |
| MarketWatch, FT, CNBC, ET, Financial Express | proposed feeds | not read | — |
| GDELT | traction signal | not read | — |
| Lemon Squeezy | payments | not read (client-rendered) | Qatar payout unconfirmed |
| AdSense | ads | read: standard invalid-traffic and framing rules; the "auto-generated content" policy page was not in the excerpt | — |

**Consequence.** The live site already displays Finnhub prices publicly. Under
Finnhub's own terms that needs Finnhub's written approval even before any
revenue feature, and a revenue feature makes it plainly commercial. EODHD and
Polygon cannot replace it on free plans. This is the owner's decision (section 7).

## 6. Existing code the plan builds on

- Ranking: `lib/curation/rank.ts` (importance 0–100, stored), `lib/ranking/financial-lead.ts` (global-first lead), `lib/news/home-v2.ts` (Top stories), `lib/news/desks.ts` (routine-notice filter), `lib/news/materiality.ts`.
- Language: `lib/curation/language.ts`; related: `lib/news/related.ts`; tickers: `content/tickers.yaml`, `content/gcc-aliases.ts`.
- Images: `lib/news/images.ts`, `lib/news/topic-photo.ts`, `lib/news/cover-query.ts`, `components/news/CoverArt.tsx`; photos hotlinked from images.pexels.com.
- Monetization already built and switched off: `components/monetise/AdSlot.tsx`, `Analytics.tsx` (first-party counts, consent), `Paywall.tsx`, `/pricing`, payment adapters for MyFatoorah and Stripe (not Lemon Squeezy), `/newsletter`, sponsor slots. Admin pages exist at `/admin/analysis`, `/admin/corrections`, `/admin/mix`.
