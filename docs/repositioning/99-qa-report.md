# Phase 7: QA report for the global repositioning

Date: 1 December 2026 (Doha). Branch `feat/global-repositioning`, compared with
`main` at `c6ebc87`. Nothing has been merged or deployed.

**How this was tested**

- Local production builds of `main` and of this branch, run side by side on
  sample data (`DEMO_MODE=1`).
- Live production data read from www.mizaan.tech (read-only).
- Five read-only runs of the analysis pipeline on GitHub's runner against the
  live stories, with the real Groq models. Nothing was written to the
  database.
- The project's checks: lint, type-check, 602 unit tests, `check:fixtures`,
  the colour check and a production build. All pass, and CI is green on the
  branch.

---

## 1. Guardrail check

### Diff summary against `main`

94 files changed:

| | Files | Lines |
| --- | --- | --- |
| New files | 62 | — |
| Changed files | 32 | — |
| Total | 94 | +9,737 / −53 |

### Frozen areas: additions only, nothing deleted

| Area | Lines added / deleted | What changed |
| --- | --- | --- |
| `lib/providers/groq.ts` | +56 / 0 | One new export (`groqDraft`) appended. The brief prompt, the Original prompt, the models, pacing and limits are untouched. |
| `lib/providers/groq-analysis.ts` | new | The analysis prompt, a new prompt beside the existing ones. |
| `lib/jobs/tasks.ts` | +9 / 0 | One call to the analysis job after the Original step, wrapped so a failure can never stop the cluster job. |
| `lib/jobs/analysis*.ts` | new | The analysis job. |
| `lib/db/schema.ts` | +39 / 0 | New `analyses` table. |
| `lib/db/migrations/0011_analyses.sql` | new | `CREATE TABLE` and two indexes only. Nothing is dropped, renamed or retyped. |
| Everything else frozen | 0 / 0 | No changes to: `lib/curation/*`, `content/sources.yaml`, `content/exclusions.yaml`, `content/sections.yaml`, `content/topics.yaml`, `lib/market/service.ts`, `lib/jobs/tracked.ts`, any provider fetch code, `vercel.json`, or any existing workflow. |
| Workflows | 1 new | `qa-analysis.yml` runs only on this branch, or by hand. It is read-only. |

Across all frozen paths: **+2,568 lines, 0 deletions.**

### Existing files with deleted lines (53 lines in total)

| Kind of change | Files |
| --- | --- |
| Positioning copy and metadata (allowed by the brief) | site description and title, the About intro, the share-card footer line, the RSS description, tagline options |
| Layout | the header pill nav is replaced by the section bar when the switch is on |
| Selection lines replaced by the content-mix layer (Phase 3) | `lib/briefing.ts` (5 stories), `lib/news/live.ts` (unflagged headlines), the newsletter route (issue order). Story text and generation are unchanged, and each has the old behaviour when the switch is off. |

### Existing articles and pages

- No story, article or section text was edited. The wire, clusters and stored
  briefs are untouched.
- Existing trust pages only gained links or a new section (the corrections
  policy). Their existing text is unchanged.

### Kill switch

I built the branch with `NEXT_PUBLIC_FLAG_GLOBAL_V2=0`. The homepage then had
exactly `main`'s 16 section headings, in the same order. These new pages
return 404 with the switch off:

- `/region/*`
- `/sector/*`
- `/briefing/evening`
- `/analysis` (the index)
- `/admin/*`

## 2. URL check

I collected every URL listed in `main`'s sitemaps (pages, news articles,
quotes, recaps), plus `main`'s other routes: feeds, API routes, briefing
dates, design pages and some deliberately bad URLs. That is **415 URLs**.

Each was requested from both builds. **All 415 returned the same status code
on the branch as on `main`.**

| Status | URLs | Why |
| --- | --- | --- |
| 200 | 385 | — |
| 404 | 23 | The deliberately bad URLs; World Bank indicator pages, which have no data in sample mode; `/calendar`, whose flag is off |
| 403 | 4 | The API rate-limit guard |
| 307 | 1 | The newsletter confirmation redirect |
| 503 | 1 | `/api/health` in sample mode |
| No response | 1 | `/api/og`, the existing edge image route, which can't fetch its fonts in the offline sandbox. It returns 200 in production. |

Story pages on production read the same stored clusters through unchanged
code, and story slugs are unchanged.

## 3. Data check (Markets Now, live production values, 1 Dec ≈ 01:00 Doha)

I ran the Markets Now builder on production's stored values.

### Index, country and commodity funds

All from Finnhub, stamped "1 Dec, 00:00 AST", and tagged "Delayed" because
it was after the US close.

| Row | Value | Change |
| --- | --- | --- |
| S&P 500 (via SPY) | $732.92 | +0.63% |
| Dow Jones (via DIA) | $507.43 | −0.03% |
| Nasdaq 100 (via QQQ) | $658.15 | +1.10% |
| Russell 2000 (via IWM) | $273.60 | −0.07% |
| UK (via EWU) | $46.64 | −0.43% |
| Germany (via EWG) | $40.22 | −0.74% |
| Japan (via EWJ) | $89.93 | +0.97% |
| Hong Kong (via EWH) | $22.36 | −0.27% |
| India (via INDA) | $53.43 | +1.25% |
| Gold (via GLD) | $332.15 | −0.67% |
| US dollar (via UUP) | $29.83 | +0.37% |

### Daily series and FX

| Row | Value | Change | Source and date |
| --- | --- | --- | --- |
| Brent crude | $91.80 | +0.66% | FRED, 24 Nov |
| WTI crude | $82.24 | +1.01% | FRED, 24 Nov |
| Henry Hub natural gas | $3.30 | +0.61% | FRED, 24 Nov |
| US 10-year yield | 4.94% | — | FRED |
| EUR/USD | 1.0894 | −0.58% | ECB, 30 Nov |
| GBP/USD | 1.3048 | −0.56% | ECB, 30 Nov |
| USD/JPY | 159.64 | +0.06% | ECB, 30 Nov |
| USD/INR | 92.31 | −0.74% | ECB, 30 Nov |
| QAR, SAR, AED | Official pegs | — | Labelled "Peg" |

### Rows with no value

Each shows "—" with its reason:

- Nasdaq Composite, VIX, CAC 40, Euro Stoxx 50, Shanghai Composite, KOSPI,
  silver, copper.
- All seven Gulf indices: "licensed exchange feed" needed.

### Bitcoin and Ethereum: "—" (see the production bug below)

**Production bug found, and it predates this branch.** www.mizaan.tech
`/quote/BTC` shows "Bitcoin $25.75" and `/quote/ETH` shows "Ethereum $15.55",
both sourced from Finnhub.

- Those are the prices of US-listed funds that trade under the tickers BTC and
  ETH, not of the coins.
- The cause is the quotes job asking Finnhub first, and Finnhub answers those
  tickers. That fetch logic is frozen, so I have not changed it.
- In the new layer, the crypto rows (and the market-reaction chips that reuse
  them) accept only CoinGecko's price and show "—" otherwise.
- The fix for the quote page needs your approval (open items).

### Changes made during QA

- **FRED oil and gas window:** the EIA oil and gas series reach FRED weekly,
  about a week late. Rows now show values up to 10 days old (previously 7),
  always with their date and the "Daily" tag.
- **Timestamps:** "Last updated HH:MM Doha time" counts only intraday values.
  Daily values and pegs show their own date.

## 4. Mix check (simulation on the live wire)

**Method**

- I simulated the homepage on 302 live stories read from production's section
  RSS feeds, with title, time, rank, source count and section.
- RSS carries neither the summary nor the source's registered region, so
  regions here are tagged from headlines alone. This **undercounts Qatar**:
  Qatar News Agency items that don't name Qatar are counted as global. The
  live site, which knows each source's region, will tag more stories as Qatari.

| | Global | Qatar | UAE | Saudi | Rest of ME |
| --- | --- | --- | --- | --- | --- |
| **Target** | 50% | 20% | 10% | 10% | 10% |
| Supply, last 24 h (125 stories) | 96% | 3% | 1% | 0% | 0% |
| Homepage lead + 4 top stories | 4 | 0 | 1 | 0 | 0 |
| Latest rail (8) | 4 | 3 | 1 | 0 | 0 |
| Morning brief (5) | 3 | 1 | 1 | 0 | 0 |
| 18 slots per day, last 24 h | 72% | 22% | 6% | 0% | 0% |
| 18 slots per day, last 7 days | 64% | 31% | 3% | 1% | 2% |

**Reading**

- The mix layer behaves as specified:
  - Short buckets pass their slots down the backfill order; every shortfall is
    logged and shown on `/admin/mix`.
  - Nothing older than 24 hours fills a top or Latest slot.
- It cannot create supply. Saudi, UAE and wider-region news is almost absent
  from today's sources, so the 50/50 target cannot be met without the new
  Gulf and Middle East sources (audit question Q4).

**Also observed:** regulator notices (RBI auctions and circulars) take most
top slots, because the existing ranking weights primary sources heavily.
That ranking is unchanged here; see open items.

## 5. AI check (Mizaan Edge analysis)

**Method**

- Five read-only runs on GitHub's runner (`scripts/qa-analysis-samples.ts`,
  workflow `qa-analysis`).
- Each run picked up to five stories from the live stories and drafted each
  piece through the real pipeline and checks, with openai/gpt-oss-120b on Groq.
- It printed each piece, its verification result and a trace of every number.
- About 50 Groq calls in total. Nothing was written to the database.

| Run | Published | Held | What the held drafts failed | Fix made after the run |
| --- | --- | --- | --- | --- |
| 1 | 0 | 1 | Headline capitals read as a name | Only one story had two sources: single-source fallback added; sentence-case headline check |
| 2 | 2 | 3 | Invented "90"; "92" rounded from 92.31; 8-word copied runs; false names ("Many Gulf") | A published draft quoted a phrase that was not checked: quote check added; hedge removal; fairer name check |
| 3 | 2 | 3 | Invented 90 and 31; a dropped hedge left 2 takeaways | Rewrite before removing; data-source names; dates |
| 4 | 3 | 2 | Copied wording (correct holds) | A published draft misread the USD/INR direction and called the spot price "futures": market rows now state their direction; oil is labelled spot; Gulf lens notes the Gulf exports oil; stricter hedges |
| 5 | 2 | 3 | Copied wording; invented "2" and "90" (correct holds) | — |

### Every number traced (run 5, published sample)

The piece is "RBI launches second overnight variable-rate repo auction as
dollar weakens".

| Number | Traced to |
| --- | --- |
| 30 (Nov), 2026 | RBI press release |
| 92.3100 | stored USD/INR, ECB 30 Nov |
| 0.74 | stored USD/INR, ECB 30 Nov |
| 91.80 | stored Brent, FRED |
| 0.66 | stored Brent, FRED |

- All sections are present.
- No copied run of 8 or more words; no unsourced quote.
- The direction is now correct: "the U.S. dollar fell 0.74% against the rupee".
- Gulf lens: "higher oil prices boost export revenues for Gulf oil-producing
  states".

### Where the AI is now

- **Grounding works.** Across all five runs, every published piece's numbers
  traced to a report or a stored value, with no copied runs and no unsourced
  quotes. Invented figures were held every time.
- **Judgement is not proven by the checks.** Before the run-4 fix, a published
  piece misread a currency move. The checks prove where facts come from, not
  whether the reasoning is right. Remaining weaker points seen:
  - generic "what to watch" items not taken from the reports;
  - one story merged two unrelated reports in the existing clustering, so its
    piece covers both.
- **Editor control.** The review queue now lets an editor publish a held piece
  after checking it, discard it, or **unpublish** a live one (`ADMIN_TOKEN`).
  See open item 3 on auto-publishing.
- **Supply.** With today's sources, few stories have two sources that carry a
  summary, so most pieces will come from the single-source fallback. They
  attribute everything to one report and show "1 cited report".

## 6. Performance and accessibility

Lighthouse 12.2.1, mobile emulation, run on this sandbox against the local
builds on sample data. Absolute times are slow on this machine (CPU-bound),
so the useful figure is the comparison with `main` on the same machine.

| Page | Perf | A11y | Best practices | SEO | LCP | CLS | TBT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Homepage, branch (2 runs) | 84 / 84 | 96 | 100 | 82 | 4.4–4.5 s | 0 | 40–70 ms |
| Homepage, `main` (2 runs) | 80 / 81 | 96 | 100 | 82 | 4.5 s | 0 | 200–240 ms |
| Story page, branch | 84 | 92 | 100 | 82 | 4.2 s | 0 | 170 ms |
| Story page, `main` | 84 | 92 | 100 | 82 | 4.2 s | 0 | 160 ms |
| `/region/qatar` | 82 | 96 | 100 | 82 | 4.7 s | 0 | 120 ms |
| `/briefing/evening` | 85 | 92 | 100 | 82 | 4.4 s | 0 | 90 ms |
| `/data-sources` | 85 | 92 | 100 | 82 | 4.3 s | 0 | 70 ms |

**Notes**

- The first homepage run on the branch scored 69, a cold-start outlier; two
  repeat runs scored 84.
- The new homepage has fewer DOM elements than `main`'s (≈1,250 vs ≈2,185) and
  less main-thread blocking time.
- **CLS is 0 on every page.** No page scrolls sideways at 390, 1024, 1280 or
  1440 px.
- **Failing audits are the same on both builds**, so they are inherited:
  - colour contrast on a few small labels;
  - "link text" for "More"-style links;
  - the bfcache;
  - "meta description". The description is in the HTML; Lighthouse misses it
    on these streamed pages.
- **LCP measured here (4.2–4.7 s) misses the brief's 2.5 s and the project's
  2.0 s on both builds.** Production should be measured with the repository's
  existing `lighthouse` workflow after deploy.
- **Mobile screenshots** are in `docs/repositioning/qa/`: homepage, Markets
  Now, a story, `/region/qatar`, the Evening Wrap and `/data-sources`. They
  use sample data and carry the demo banner.

## 7. Open items

### Your decisions

1. **The BTC/ETH production bug.** May I change the quotes job so crypto
   symbols are priced by CoinGecko only? That touches frozen fetch logic,
   which is why I'm asking. Today `/quote/BTC` shows a fund's price as
   Bitcoin's.
2. **Content supply for the 50/50 mix (audit Q4).** May I trial Gulf and
   Middle East sources, checked with the probe workflow? Candidates: Saudi
   Press Agency, WAM, KUNA, ONA, BNA, Egypt's MENA.
3. **Analysis publishing mode.** Should the job:
   - auto-publish pieces that pass every check, which is what the brief
     describes and what's built now; or
   - hold every piece for an editor's click for the first weeks? This is a
     one-line change.
4. **Ranking weights.** Regulator notices dominate the top slots. Should I
   propose a tuning of the primary-source weight? That changes existing
   ranking logic.
5. **Clustering.** One cluster joined two unrelated reports (a dollar story
   and an RBI notice). May I propose a guard?
6. **Earlier open questions** — are these acceptable?
   - Movers, the session recap and the "Watch" videos strip left the homepage.
   - Deal rails use a 7-day window.
   - Region tags are worked out when pages load rather than stored.
7. **Gulf market data (audit Q2):** the licensed-feed enquiry is still to be
   decided.

### Your actions in Vercel (no code)

- **`ADMIN_TOKEN`:** any long random string. It opens `/admin/mix` and
  `/admin/analysis`.
- **`RESEND_API_KEY` and `RESEND_AUDIENCE_ID`:** open Morning Brief signups.
- **Vercel KV (free tier):** shares cached data between server copies. This
  fixes the sometimes-empty calendar and the brief blank pages after deploys.

### What happens on merge

- The `migrate` workflow adds the `analyses` table automatically. It is
  additive.
- The next pipeline run starts writing analysis pieces, 2–4 a day.
- The new homepage, navigation and pages go live, because the `globalV2`
  switch defaults to on. Setting `NEXT_PUBLIC_FLAG_GLOBAL_V2=0` in Vercel and
  redeploying returns the site to today's layout.

### Recommended next steps

- Approve item 1.
- Then merge.
- Then run the production `lighthouse` workflow and the smoke test, and watch
  `/admin/analysis` for the first days.
