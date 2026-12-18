# Front page enhancement — changelog

Owner brief of 18 Dec 2026. Every change is behind one of six switches in
`content/flags.ts` (all `false` today). With all six off the site is
pixel-identical to before (Phase 6 check: 6 pages × 2 sizes, 0 pixels
different from commit ef4e687).

| Phase | PR | Switch | What |
|---|---|---|---|
| 1 | #211 | `m3Brand` | Clean ticker (no provider names; one time line per row; full source in tooltip and for screen readers; "Sources and delays" links), CoinGecko credit, larger wordmark, headline size table, sub-headlines (brief → summary → stored data → nothing), all-caps headlines in sentence case. New CLAUDE.md section. |
| 2 | #212 | — (data) | Index, sector and country funds added to the nightly price history (history only, never movers). |
| 2 | #213 | `m3Charts` | Market board (S&P 500 via SPY, Nasdaq via QQQ/ONEQ, NYSE shares Mizaan tracks), sector and world bars, Market wrap card on a 2% day; second market row hidden on the homepage only. |
| 3 | #214 | `m3Desks`, `m3Video` | Page order; Live wire limited to finance; Editor's Picks (pins in `content/editors-picks.yaml`); Tech & AI with chip-share bars; routine notices out of Trending, Wall Street and Picks; movers link only to stories naming the company; Calendar without empty groups; image rules (new topic pools, no generic or repeated photo, 1920px lead, visible credit); three single-video places. |
| 4 | #215 | `m3Funds` | Funds and ETFs desk and `/markets/etfs` (price returns from stored closes); futures and options strip and `/markets/derivatives` (FRED VIX, VIX3M, VXN, OVX, GVZ; CFTC Commitments of Traders via `lib/providers/cftc.ts`). |
| 5 | #216 | `m3Sharia` | Sharia-compliant finance block (issuer-stated facts, linked and dated), Sharia ETF tab, Islamic finance news, Sharia lens (unpublished), SPUS against SPY; company screening stays off. |
| 6 | this PR | — | `e2e-m3` CI job (done-list browser tests + mobile Lighthouse), 17 Dec Market wrap replay, Live wire skips stories shown below (`m3Desks`); the homepage Funds block draws only its first group and links the others to `/markets/etfs` (`m3Funds`; about 820 fewer page elements), this changelog and `SWITCH-ON.md`. |

## Hidden or replaced when a switch is on (restored by turning it off)

- `m3Brand`: provider names beside homepage prices (still in tooltips, for
  screen readers and on quote, data and article pages); the old footer and
  `/data-sources` wording.
- `m3Charts`: the second market row (index board), on the homepage only.
- `m3Desks`: the Calendar's "coming soon" lines; generic stock photos on
  finance and tech stories outside the Gulf (drawn cover instead); stories
  already shown below in the Live wire.
- `m3Video`: the four-video "Watch" rail (three single places instead).
