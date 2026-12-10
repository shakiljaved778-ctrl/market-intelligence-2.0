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
