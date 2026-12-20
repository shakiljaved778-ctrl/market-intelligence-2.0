# CLAUDE.md — Mizaan Intelligence (MarketIntelligence 2.0)

> Brand: **Mizaan** (wordmark MIZAAN + "intelligence"), domain **mizaan.tech**.
> Theme (rebrand): **dark default** is a warm **charcoal-black** canvas (`#0b0a09`,
> no blue cast) with a restrained **warm-brown / caramel** accent and fine film
> grain; light is a warm cream with near-black ink. Bold modern sans display (Geist,
> `.display`, weight 700/800, tight tracking), Newsreader for editorial body, Geist
> Sans UI, Geist Mono figures. The accent is that **brown** (`--iris` = "the
> accent", caramel `#c0875a` on dark / rich brown `#8a5a30` on light; `--on-iris` is
> the text that sits on it), reserved for OUR OWN computed content — distinct from
> the monochrome chrome and from price-direction green. Large rounded cards
> (`--r-card` 20px) + soft, warm shadows; `.accent-panel` is a near-black warm panel
> with a faint amber glow (kept subtle, not a coloured wash). Data colour (gain/loss)
> stays reserved for price direction, always with a glyph + sign.

Standing rules for this repository. Condensed from the master prompt (§2, §3, §4,
§10, §17). These are non-negotiable; read them before writing code.

## What this is

Financial news, market data and **signal-ranked** intelligence. We don't beat the
wires on speed or licensed data — we beat them on **signal**: which stories matter,
which instruments they move, how markets responded.

**The signal is deterministic; the summaries are AI.** Clustering, ranking, entity
extraction and the session recaps are computed **deterministically** from data we
hold — no model in the loop, and that stays true. On top of that, each story now
carries an **AI-written summary** (owner decision, 2026-09 — this lifted the
former "V1 has no LLM" rule): original prose synthesised from the story's facts and
cited sources via Groq (`lib/providers/groq.ts`). Rankings are facts about
coverage; summaries are AI interpretation — keep the two visibly distinct, label
the AI content, and never imply the *rankings* are AI-written.

## Hard constraints (non-negotiable — §2)

- **Paid services need the owner's named approval** (owner decision, 2026-11-12 —
  this replaced "no paid APIs, no paid SaaS"). A paid data feed, scheduler, host or
  payment gateway may be used only when the owner has approved that specific
  service with its monthly cost stated first. Never sign up, upgrade or add a
  billable key on your own. Free signup keys (Finnhub, FRED) are fine.
- **LLM use is limited to AI summaries via Groq** (owner-approved, free tier), and
  only in scheduled jobs / the backfill script — never on page render, always
  cached (§2), and always original content (never source text, §10). No other
  hosted-model key, and the *ranking/clustering* engine stays model-free.
- Next.js 15 App Router, TypeScript `strict: true`. Vercel deployment. Vercel
  Postgres (Neon) + pgvector + Vercel KV, free tiers.
- **All external calls go through `lib/providers/*`.** No component ever calls a
  vendor URL. `lib/providers/*` is the only place `fetch()` may target a third party.
- **Every external call is cached in KV with an explicit TTL.** An uncached call to a
  rate-limited vendor is a bug. Pages never trigger vendor calls — quotes are fetched
  in scheduled batches, written to KV/Postgres, served from cache.
- **Never display a fabricated number** (owner decision, 2026-11-12 — this replaced
  "the site renders useful content with zero keys / fixture mode"). In production a
  missing value renders an honest empty state. `fixtures/` is sample data for
  `DEMO_MODE=1` only (local dev, unit tests, visual tests); it is reachable solely
  through `lib/demo/` (plus `lib/content/authored.ts` for the authored Eureka
  explainers), and `pnpm check:fixtures` fails CI on any other import. Never set
  `DEMO_MODE` in production.
- **Every price carries its source and its time** (and its delay, if any). Read
  prices through `lib/market/service.ts` (`getQuote` / `getSeries`), which returns
  `{ status, value, source, asOf, delayMinutes }`; render the stamp with
  `PriceStamp`. Draw a percentage move with `ChangePill` so glyph, sign and colour
  come from one number.
- **No third-party price widgets.** The QSE TradingView widget (owner-approved
  2026-11-27) was removed on 2026-11-28 at the owner's request: TradingView
  stopped serving QSE symbols to embeds and it showed an empty table. Gulf prices
  return only with a licensed feed (owner decision with cost,
  `docs/GCC-DATA-PROVIDERS.md`).
- Business details (operator, location, contact, editor) live in
  `content/site.config.ts`. A `null` field is hidden, never shown as a placeholder.
  Ask the owner for values; do not invent them.
- Lighthouse: Performance ≥ 90 mobile, Accessibility ≥ 95, CLS < 0.05, LCP < 2.0s.
- 90-day retention on `articles` and intraday candles from Phase 1, in the EOD job.

## Scheduling (§3)

Vercel Hobby caps cron at once-per-day. **Split trigger from compute:**

- `/api/cron/*` routes are plain HTTP endpoints authed with
  `Authorization: Bearer ${CRON_SECRET}` (401 otherwise).
- **GitHub Actions** scheduled workflows call those routes on real intraday
  schedules, and run the heavy ingest/cluster work in the runner (full Node, local
  embeddings) writing directly to Postgres. Vercel serves pages only.
- Keep **one** daily job in `vercel.json` (EOD/retention) so the Vercel path stays
  exercised. Every workflow gets `workflow_dispatch` + a concurrency group.

**The pipeline (owner approval, 2026-11-20).** GitHub delays and drops scheduled
starts (on 2026-11-19/20 the */10 ingest ran 4 times in 24 h, the */20 cluster
job 3 times, and the market-hours quote loop started after the US close), but a
`workflow_dispatch` start is immediate. So `pipeline.yml` runs
`scripts/pipeline-loop.sh` for ~5 hours and then **dispatches its own next run**
(GITHUB_TOKEN may trigger `workflow_dispatch`):

- ingest + cluster/rank/AI every `PIPELINE_INTERVAL_MIN` (repo variable, default
  30) minutes, in the runner, writing to Postgres;
- `/api/cron/quotes` every 15 min in the US session (09:25–16:15 New York), hourly
  otherwise; `/api/cron/macro` once per run.

It stops on HTTP 402 (deployment disabled), ends a run after 3 failing cycles, and
restarts itself only after a run of 30+ minutes, so a broken pipeline cannot spin;
`41 */3 * * *` is the backup restart. Kill switch: repo variable
`PIPELINE_ENABLED=false`. A story whose AI summary failed is retried at most every
6 h (`BRIEF_RETRY_AFTER_S`, KV) so the frequent runs don't drain the Groq free tier.
`ingest.yml`, `cluster.yml` and `quotes-session.yml` are now manual-only;
`quotes.yml` (*/5), `macro.yml` (0 */6) and `eod.yml` (0 22) keep their schedules as
idempotent extras. The repo is public, so runner minutes are free; Vercel sees
~45–50 quote calls a day plus macro.

## Stack (exact — §4)

Next.js 15 App Router / React 19 (Server Components default; `'use client'` only for
interactivity) · TypeScript 5 `strict` (no `any` outside typed shims) · Tailwind v4 +
CSS custom properties · shadcn/ui **heavily restyled** (never ship the default look) ·
Lightweight Charts (price) + Recharts (macro) · Vercel Postgres + pgvector via Drizzle
(migrations committed) · Vercel KV · `@xenova/transformers` model
`Xenova/all-MiniLM-L6-v2` (384-dim, local, no key) · Zod at every boundary ·
`rss-parser` · GitHub Actions + one Vercel cron · Vitest + Playwright · ESLint +
Prettier + `tsc --noEmit`. **Single Next.js app, not a monorepo.**

## Content & legal (§10) — stricter because there is no analysis layer

**Permitted:** headline, dek (≤ 40 words), source name, timestamp, outbound link; our
own computed narrative from price/volume/macro data; full use of primary sources
(filings, central-bank statements, exchange notices, government stats, press
releases); quoting ≤ 25 words from any single article, quoted, attributed, linked.

**Forbidden, enforced in code:**
- Any column, cache or file containing **third-party article body text**. The
  `articles` table has **no body column, ever**.
- Scraping behind a paywall or disallowed by `robots.txt` — robots check lives
  **inside** the fetcher.
- Ingesting from any source absent from `content/sources.yaml` with an explicit
  `license_note`.
- Rendering a dek longer than 40 words (truncate at the formatter + "read at source").
- **PR Newswire (owner decision, 2026-11-28): headline and link only.** The
  `prnewswire-financial` feed is read with `headline_only` (no description stored,
  no AI article from it alone) and `deals_only` (deal releases only); its M&A,
  venture-capital and private-placement category feeds are `headline_only` too.
- **Editorial exclusions (owner decision, 2026-11-19 — strict).** No news about
  the Qatar Central Bank, and nothing about Qatar politics, government or
  diplomacy. Terms live in `content/exclusions.yaml`; `lib/curation/exclusions.ts`
  applies them at ingest, in the cluster job (no clusters, no briefs), at read
  time (hidden from every list/feed/sitemap; the story page 404s) and on AI
  articles. Never add the `qcb-news` source or the QNA Qatar/General/Analysis
  feeds.

**English only (owner decision, 2026-12-02).** Mizaan publishes in English.
Feeds that also carry translated copies of a release (PR Newswire's category
feeds sent Russian, German, French and Spanish copies) are filtered by
`lib/curation/language.ts` — deterministic, no model: a non-Latin script, or
several function words of another European language and fewer English ones.
It applies at ingest (dropped and logged as `notEnglish`) and at read time
(`isAllowedStory`: hidden from every list, feed and sitemap; the story page
404s). Words shared with English or found in names ("de", "la", "al", "se",
"com", "van"…) are kept out of the word lists so Gulf and company names pass.

## Dual currency (§7)

Storage is always **USD**. QAR is presentation only, pegged **3.64 QAR = 1 USD**
(constant in `lib/currency/peg.ts`, with `pegReviewedOn`). Convert non-USD
instruments to USD at ingestion (Frankfurter), store the rate used, never re-derive
history with today's rate. **Percentages, ratios and index levels are
currency-neutral — never convert them** (unit-tested rule). Toggle persists in a
cookie so Server Components render the right figures without a client flash.

## What not to do (§17)

- Never show a sample, illustrative or generated figure in production — an empty
  state is the only acceptable substitute for missing data.
- No hosted-model key other than Groq for summaries; keep ranking/clustering model-free.
- Never imply the rankings/recaps are AI-written; always label the AI summaries and
  carry the not-advice + verify-against-sources disclaimer.
- Never call vendor APIs from React components or on page render.
- Never store or display third-party article bodies.
- No sub-daily cron expression in `vercel.json` (Hobby deploy fails).
- Never convert percentages, ratios or index levels between currencies.
- Never ship default shadcn styling.
- No `any`, no inline ESLint-disable, no committed secrets, no skipping the gates.

## Design one-liner (§12)

Chrome is monochrome; **colour belongs to data**. Saturated colour comes only from
(a) price direction (`--gain`/`--loss`, always paired with ▲/▼ and a sign — never
colour alone) and (b) the `--iris` accent, reserved **exclusively** for our own
computed content (recaps, scores, source counts) — it *means* "this is ours". Type:
Newsreader (headlines/recaps), Geist Sans (UI), Geist Mono `tabular-nums` (all
figures). Hairline rules + surface elevation, not shadows.
Story headlines are bold sans (Inter, `font-sans font-bold`) — owner decision,
2026-11-27; Newsreader stays for section titles and recap prose.

## Headline rule (owner decision, 2026-12-01 — applies everywhere, going forward)

- **A displayed headline is at most 12 words and 80 characters**
  (`HEADLINE_MAX_WORDS` / `HEADLINE_MAX_CHARS`, `lib/news/headline.ts`), in
  sentence case, no clickbait.
- **The line under a headline never repeats it** (`dekRepeatsHeadline`): when a
  feed sends its title as the description, no summary line is shown.
- The source's own headline is **stored untouched** (`clusters.title`) and listed
  with its report on the story page. A longer one is shown as its AI short form
  (`clusters.short_title`, Groq in the cluster job, `lib/jobs/headlines.ts`) only
  when `shortHeadlineIssues` finds no name, number or outcome missing from the
  source; otherwise as `trimHeadline`. The swap happens once, in
  `lib/news/read.ts` (`presented`); logic that classifies a story reads
  `sourceTitle ?? title`.
- Every new headline producer (AI prompts, filing headlines, authored content)
  must meet the rule; `lib/news/headline-site.test.ts` fails the build if a
  served headline does not.

## Financial lead rule (owner decision, 2026-12-17 — applies to the homepage)

- **The homepage opens with the most impactful GLOBAL financial news.** The
  lead and the first Top stories cards (up to 3) go to, in order: a global IPO
  (a major raise, a major exchange such as NYSE/Nasdaq/LSE/HKEX, a blue chip,
  or a listing covered by more than one source; never a blank-cheque SPAC), a
  large deal (M&A, PE buyout, VC round above the ranking engine's size
  thresholds, or a bank / financial-institution merger of at least $0.5bn, with
  a blue chip, or reported by several sources), blue-chip results, other
  blue-chip company news. Central-bank decisions and big market moves fill only places those
  leave empty. The rest of the page keeps its existing order.
- **Global means not India-centric and not Gulf-centric** (region pool
  `intl`, no Indian market markers); Gulf stories keep their prominent places
  further down. Opinion and ceremonial items never lead.
- **Fresh:** the last 24 hours; the window widens to 48 h, then 72 h, only
  when fewer than two stories qualify. One story per company. Nothing
  qualifies → the global-first fill below applies.
- Deterministic, no model: `lib/ranking/financial-lead.ts`, settings in
  `config/financial-lead.json`, switch `financialLead` in `content/flags.ts`
  (set to `false` to roll back). An editor's pick still keeps the lead slot.
- **Global first, every day (owner decision, 2026-12-20).** Top stories always
  opens with at least two global stories (`minGlobalAtTop`), the lead included.
  When the categories above leave places empty, the most important global
  financial stories by the importance score shown on the cards fill them
  (`globalTopFill`, same global test: international pool, not India-centric,
  no opinion). Weekends:
  the window reaches back to 72 h (`weekendMaxAgeHours`), since global wires
  stop on Friday while Gulf markets trade on Sunday. The remaining Top stories
  are ordered by that importance score; Gulf stories follow the global ones.
- **No routine regulator notices in Top stories** (owner decision, 2026-12-17):
  a story whose only sources are RBI notices or SEC press releases/statements
  (`rbi-press`, `sec-press`, `sec-statements`; list in `content/top-stories.ts`)
  never fills the Top stories block, the lead included. It stays on the wire,
  in its section and on its page; SEC EDGAR company filings are not affected,
  and a notice another source also reports still counts.
- **No central-bank speeches in Top stories** (owner decision, 2026-12-17):
  everything from the Fed and Bank of England speech feeds, and any item from a
  central-bank feed whose headline marks it as a speech, interview, transcript,
  remarks or testimony (`isCentralBankSpeech`, `content/top-stories.ts`), stays
  out of Top stories. Rate decisions and other central-bank news stay eligible.

## Curation engine tuning (§9) — recorded per the Phase 4 gate

**Embeddings.** Default is `HashEmbedder` (deterministic, offline, 384-dim) so the
build/tests/wire run with no model. The mandated `all-MiniLM-L6-v2` (via
`@xenova/transformers`) is used in the Actions runner when `EMBEDDER=minilm`; it
loads dynamically and never enters the Next serving bundle.

**Clustering** (`lib/curation/cluster.ts`): score = embedding cosine + overlap
boost, single-link within a 48h window. With the HashEmbedder, paraphrase cosine
is weak, so the overlap boost dominates: `BOOST_TICKER=0.30`, `BOOST_ENTITY=0.30`,
`BOOST_TOPIC=0.10` (cap 0.45), `SIM_THRESHOLD=0.50`. Evidence: on the fixture wire
this merges one Fed decision across four sources into **one** cluster and one
OPEC+ story across three, while keeping the SEC enforcement and Apple items as
singletons (`lib/curation/pipeline.test.ts`). Country entities (e.g. Qatar) do not count towards the entity
boost: a national news agency names its country in nearly every story, so a shared
country is not a shared event (same test file). Three more guards (2026-11-19, from 84 real
QNA headlines: 29 clusters before, 63 after): the wire-agency dateline ("Doha,
<date> (QNA) -") is stripped before embedding; a Gulf-region report never
merges with a report about a different region; and two reports from the SAME
feed must clear `SAME_SOURCE_THRESHOLD=0.70`. The topic boost counts only alongside a shared ticker or
specific entity (2026-11-20): a shared theme such as AI merged "S. Korea's
exports top $1 trillion on AI chip boom" with "Anthropic's record listing"
(cosine 0.44 + topic 0.10), giving the export story Anthropic's ticker. With `EMBEDDER=minilm`, lower boosts
to ≈0.12 and raise `SIM_THRESHOLD` toward ~0.68 pure cosine.

**Ranking** (`lib/curation/rank.ts`), weights sum to 1, one place, tunable:
`W_SOURCES=0.40` (distinct sources, log-scaled), `W_TIER=0.20` (regulator/primary
1.0, wire 0.7, outlet 0.55), `W_MARKET=0.25` (max |move| of tickers / 5%),
`W_PRIMARY=0.15` (a regulator/primary source present). Multiplied by a recency
factor (18h half-life, floored at 0.18 so covered news doesn't vanish but stale
stories decay below fresh ones). The outlet tier (0.55) and floor (0.18) were
tuned up/down from 0.4/0.30 so fresh reputable-outlet stories (e.g. The
Conversation) surface on the homepage instead of sitting under week-old feeds.

**Legal invariant.** `articles` has no body column — guarded by
`lib/db/schema.test.ts`. robots.txt is checked inside the fetcher
(`lib/curation/robots.ts`). Only sources in `content/sources.yaml` with a
`license_note` are ingested.

## Sections & editorial mix (§13)

Every cluster gets a **section** — the top-level editorial vertical — assigned
**deterministically** by keyword rules in `content/sections.yaml`
(`lib/curation/section.ts`), exactly like topics/entities. No model.

- Financial verticals (`financial: true`): **markets**, **economy**, **crypto**
  (digital assets) and **realestate** (housing/property). Crypto & real estate are
  checked ahead of the generic "any instrument → markets" fallback in
  `classifySection` so a ticker-bearing story isn't swallowed by markets.
  Everything else — **technology** (Tech & AI), **health**, **sports**,
  **entertainment** (Culture), **science**, **world** (geopolitics) and **eureka**
  (Nobel ideas) — is non-financial.
- **Product rule (owner decision, 2026-11-12):** markets and economy LEAD, with
  GCC first. Non-finance sections keep their own pages but are capped to one row
  each on the homepage. This replaces the old "at least ~30% non-financial" rule;
  the old guard in `lib/curation/section.test.ts` is replaced in Phase 2 of
  `docs/IMPLEMENTATION_PLAN.md`.
- Non-financial feeds live in `content/sources.yaml` under the same rules: primary
  gov/agency feeds (NASA, WHO, CDC, BLS, World Bank) are public-domain/open;
  commercial outlets are added headline+dek+link only and left `active: false`
  pending feed/terms verification (§6, §10).

**Images.** Cards carry a cover image. `RawArticle.imageUrl` is an optional
**reference** (a URL / og:image), never stored body text — the no-body invariant
still holds. When absent, `components/news/CoverArt.tsx` renders a deterministic,
on-brand SVG cover (offline, no vendor call on render). Section covers/tags use a
**muted section tint** for the motif only — it avoids gain-green / loss-red and
never touches chrome or data, so §12 holds.

**Topic photos (owner request, 2026-12-15).** The 7.1 resolver ranks *generic*
photos on finance stories outside the Gulf last (`kind: "stock"`). Such a story gets a
photo of the subject its headline names (oil → refinery/tanker, the dollar →
banknotes, the Fed → Washington, Japan → Tokyo…), by deterministic keyword rules
in `lib/news/topic-photo.ts` (first match wins: subjects, then places, then
generic "stocks" → Wall Street). The cluster job fills one Pexels pool per topic
(`filler:topic-<id>` in `photo_sets`, weekly, ≤ 10 pools a run); pages only read
the pools. Charts and Gulf place photos keep priority; with no topic the story keeps its
stored photo (`kind: "stock"`, owner request 2026-12-16), and the drawn cover
shows only when no photo is stored.

## Build discipline (§14)

Work **phase by phase**. At each gate: stop, report what was built, show acceptance
evidence, **wait for approval**. Conventional commits, one feature branch per phase.

## Rules for every task

Updated 2026-11-12 with the owner's approval (see `docs/IMPLEMENTATION_PLAN.md` §8).
The earlier blanket bans on visual, navigation and copy changes are replaced by the
scoped rules below.

- **Visual design.** Until the owner picks a palette direction in Phase 3, build new
  states and components from the EXISTING tokens, class names and components only —
  no new colour, font or spacing value. Phase 3 (and only Phase 3) may change the
  design system, after the owner approves a direction from screenshots.
- **Navigation and layout.** Keep every existing URL working (add a redirect if a
  route must move). The homepage layout and section order may change as the plan
  requires. Do not remove or rename a section without the owner's say-so.
- **Brand.** Positioning stays "GCC and global market intelligence". Copy must only
  claim what the site delivers today; a claim that is not true must be rewritten,
  and the rewrite shown to the owner in the phase report. Do not change the logo.
- Prefer server-side, data-layer, metadata and config changes over UI changes.
- Before editing, show a plan listing the files you will touch. After editing, list
  what changed and why.
- Never expose API keys to the client. Never commit secrets. List every new
  environment variable in `.env.example` with a comment.
- Informational only: no personalised buy, sell or hold language anywhere.
- Run lint, type-check, tests, `pnpm check:fixtures` and a production build before
  declaring a task done. Stop at the end of each phase and wait for the owner.

## Global Repositioning (Nov 2026)

Owner brief of 2026-11-30 ("Master prompt — Mizaan repositioning &
enhancement"); full text of the positioning in `docs/repositioning/POSITIONING.md`,
audit in `docs/repositioning/00-audit.md`. **This section supersedes only the
rules above on positioning, brand voice, audience and homepage priorities** —
including "Positioning stays 'GCC and global market intelligence'" and the
2026-11-12 "markets and economy LEAD, GCC first" homepage rule. **Every rule above
on data, content generation, LLM use and APIs is unchanged.** Any other conflict
goes to the owner.

- **Positioning:** a global source of finance and investment news and market
  intelligence, with a Gulf edge (what happened, why it matters, who is affected,
  how markets reacted, what to watch, and the impact on the Gulf). Category
  benchmarks are never copied, named or implied as affiliates in public copy.
- **Audience:** finance professionals as core power users, plus a wider global
  readership — scannable at the top, deep underneath.
- **Content mix target:** Global 50%, Qatar 20%, UAE 10%, Saudi 10%, rest of the
  Middle East 10%, enforced by an additive selection layer with the shares in a
  config file; shortfalls backfill from the next-closest bucket and are logged,
  never padded with stale items. The Qatar exclusions above still apply.
- **Voice:** authoritative, neutral, precise, fast; numbers first, context
  second, opinion labelled; no hype, clickbait or emojis in news.
- **Guardrails:** existing articles and section content are never edited or
  removed (presentation, tags and surfacing only); data sources, APIs, keys,
  rate limits, fetch logic and content-generation prompts, pipelines and
  schedules are frozen — new behaviour is an additive layer; database changes
  are additive only; every existing URL keeps resolving; never fabricate.
- **Decided at the Phase 0 gate (2026-11-30):** geo-tagging is deterministic (no
  AI classifier); story impact is High/Medium/Low from the importance score and
  the market move (no Bullish/Bearish); new AI analysis runs on Groq in
  scheduled jobs, cached; takeaways for older stories only where an AI brief
  exists; "Ask Mizaan" deferred until a design and cost are approved.
- **Workflow:** branch `feat/global-repositioning`; no merge to `main` and no
  deploy without the owner's approval.
- **Tagline:** options in `content/brand.ts`; none shown until the owner picks.

## Front page enhancement (Dec 2026)

Owner brief of 2026-12-18 ("MASTER PROMPT: Mizaan Intelligence, front page and
content enhancement"). **Every section above stays in force**; this section only
adds rules and records four narrow exceptions the owner approved in that brief.
Any other conflict with the rules above goes to the owner. Work ships behind
six switches, default off (`lib/flags.ts`, `content/flags.ts`): `m3Brand`,
`m3Charts`, `m3Desks`, `m3Video`, `m3Funds`, `m3Sharia`. With all six off the
site is unchanged. New homepage blocks go on the live `m2Ws6` path of
`components/home/HomeV2.tsx`; `frontPageV2` stays off and untouched.

**Approved exceptions (owner, 2026-12-18):**
- **E1, provider names.** On the homepage ticker, index board, Markets now,
  movers and watchlist rail the source name no longer has to sit beside each
  price. **Time and delay still do**: one line per row ("Close, 17 Dec") and
  the item's own date when it is older than the rest (`lib/market/row-stamp.ts`).
  The full source stays in the tooltip and for screen readers, each block links
  "Sources and delays" (`/data-sources`), and quote, data and article pages keep
  their full stamps. Done with a display option (`{ provider: false }`) on
  `stampText` / `compactStamp` / `quoteStamp`; stored provenance is unchanged.
  CoinGecko's linked credit is in the footer and on `/markets/crypto`.
- **E2, type sizes.** The wordmark (mark 28/34px, MIZAAN 22/27px bold,
  Intelligence 12/14px semibold in `--ink-2`, phone/desktop) and the headline
  table (lead 32→42px 800, card 21px 700, compact 17px 700, section titles
  26–28px Newsreader) are approved. No new font family and no new colour.
- **E3, Tech & AI.** It may take a full homepage block instead of one row. Its
  section classification does not change.
- **E4, new free data.** The CFTC weekly Commitments of Traders report and four
  more FRED volatility series (`VXVCLS`, `VXNCLS`, `OVXCLS`, `GVZCLS`) may be
  added. Nothing paid.

**Decided at the Phase 0 gate (owner, 2026-12-18):**
- The US-listed country funds **QAT, KSA and UAE** may be shown as Qatar, Saudi
  Arabia and UAE market readings, named by country and never as QSE, TASI or
  ADX. A licensed Gulf index feed still needs the owner's approval with cost.
- The index funds (SPY, QQQ, ONEQ, DIA, IWM) and the ETF lists may be added to
  the nightly price-history job (never to the stock universe, so a fund is
  never a "mover"), with a once-daily fund price run after the US close.

**Sub-headlines (4.3).** The line under a headline is 12–24 words, adds a
number, cause or consequence, never repeats the headline, and comes from the
first of: the validated AI brief's first sentence; the source's own summary
without its dateline; a computed line from stored data (the move of a share the
headline names, with its date); nothing — never filler
(`lib/news/subheadline.ts`). No new AI calls and no prompt changes; PR Newswire
stays headline and link only. A headline published in full capitals is shown in
sentence case.

**Homepage desks (Phase 3, `m3Desks` / `m3Video`).** Page order per the brief
(6.1); a story appears once on the page. Editor's Picks: four stories not in
Top stories, one each from macro, deals and IPOs, the Gulf and technology,
by the materiality score; pins in `content/editors-picks.yaml` always expire
(not `featured.yaml`, which takes the lead); the Top stories exclusions
(notice-only regulators, central-bank speeches) apply. Routine notices
(auctions, money-market operations, meeting dates, letters, enforcement
actions under $10 million, private placements under $25 million) stay out of
Trending, Wall Street and Picks (`lib/news/desks.ts`). A mover links to a
story only when the story names the company. With `m3Desks` on, a generic
stored photo on a finance or tech story outside the Gulf gives way to the drawn
cover, and a photo is never repeated (owner brief 2026-12-18: "no image is
better than a wrong image"; this replaces the 2026-12-16 "keep the stored
photo" choice while the switch is on). Video places: real title, channel,
date and thumbnail, last 14 days, one per channel; none → no place.

**Funds and Sharia (Phases 4–5, `m3Funds` / `m3Sharia`).** Fund prices and
returns come only from stored daily closes (price return, dividends excluded),
priced once a day by the EOD history job; funds never join the stock universe.
Fees and assets appear only from a reviewed facts file with the issuer's link
and an "as of" date. The CFTC Commitments of Traders report is read by
`lib/providers/cftc.ts` (weekly, KV); its date is shown as the CFTC states it,
never with an assumed weekday. Sharia funds are labelled "Described as
Sharia-compliant by its issuer", with only facts read on the issuer's page
(`content/sharia-funds.ts`, linked and dated); the block always carries
"Information only. Not a fatwa, a certification or investment advice."
Sharia lens notes (`content/sharia-lens.ts`) are hand-written and stay
`published: false` until the owner and a qualified adviser approve them;
company screening (`content/shariah-standard.ts`) stays off
(`docs/m3/SHARIA-ADVISER-REVIEW.md`).

**Always:** never an invented number, quote, video, fund or date; a homepage
block with no data disappears (never "coming soon"); information only, no buy,
sell or hold language.
