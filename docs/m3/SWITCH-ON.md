# Front page enhancement — switch-on order

Switches live in `content/flags.ts` (the repo switch file: production builds
read it; Vercel environment variables do not reach them). To switch one on,
set it to `true` in a small PR and merge it; to roll back, set it to `false`.

| Order | Switch | Ready when | Check after |
|---|---|---|---|
| 1 | `m3Brand` | Now. | Footer and `/data-sources` wording; ticker shows "Close, <date>"; `/api/health` lists `m3Brand`. |
| 2 | `m3Desks` | Now. Decide whether "Markets now" stays (it sits after the market board). | Editor's Picks and Tech & AI on the homepage; `frontpage-preview` (coverage_only) lists each block's stories. |
| 3 | `m3Charts` | Every board fund has ≥ 250 stored closes (`m2-data-status` prints "funds ready"). The nightly job fills 12 five-year histories a night from 18 Dec: about 3 nights for the board's 27 funds. | Market board, bars; on a 2% day the Market wrap card. |
| 4 | `m3Funds` | The ETF desk funds are stored too (about 2 more nights), and a spot check of 10 prices against the issuer or exchange has been done. | `/markets/etfs`, `/markets/derivatives`; the CFTC report date matches the CFTC's. |
| 5 | `m3Sharia` | The Sharia funds are stored (same nights as 4). Lens notes stay hidden until the adviser approves them; the block works without them. | Disclaimer line on the block; issuer links open. |
| 6 | `m3Video` | `YOUTUBE_API_KEY` is set in Vercel (Production) and the next macro run reports `videosStored` > 0. Until then the places simply do not show. | Up to three videos, one per channel, last 14 days. |

Everything on at once is safe (each block hides when its data is missing),
but in this order each step is checked on live data before the next.
