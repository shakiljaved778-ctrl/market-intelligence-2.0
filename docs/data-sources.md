# Data sources — provider and licence register (v3)

The v3 brief (§3.7) asks for each data provider's **display and redistribution
terms** to be recorded before its data is shown publicly. This file is that
register for the v3 work. The full earlier table, with every provider and its
attribution, is [`DATA-LICENCES.md`](DATA-LICENCES.md); the public page is
`/data-sources`.

**How to read the status column**

- **Confirmed**: the terms were read and allow what we do.
- **[CHECK ON PROVIDER SITE]**: not yet confirmed against the provider's current
  terms. The v3 build environment cannot reach these sites, so these were not
  re-read on 3 Dec 2026. Confirm before the related flag is switched on in
  production.

No paid service is used. Every value is stored by a scheduled job and shown
with its source and date; pages never call a provider.

## Phase 2 (`dataV3`): sources and what they feed

| Source | What we take | Pages | How it reaches us | Attribution shown | Display terms |
|---|---|---|---|---|---|
| **ECB reference rates** (via Frankfurter) | Daily USD rates for EUR, GBP, JPY, CHF, INR, CNY, plus AUD, CAD, HKD, SGD, KRW, IDR, BRL, MXN, ZAR, TRY | `/markets/fx` | Macro job, one request, stored in `fx_rates` | "ECB reference rate" + date on every row | ECB publishes reference rates "for information purposes only"; reuse with source credited. [CHECK ON PROVIDER SITE] |
| **FRED** (St. Louis Fed) — IMF Primary Commodity Prices | Monthly copper, aluminium, wheat, EU natural gas (TTF), Japan LNG | `/markets/commodities` | Macro job (`lib/economy/series.ts`, group `world`) | "FRED (IMF primary commodity prices)" + month | IMF data republished by FRED; FRED marks some third-party series as copyrighted. [CHECK ON PROVIDER SITE] for each series |
| **FRED** — ECB deposit facility rate (`ECBDFR`) | Daily policy rate | `/markets/rates` | Macro job | "FRED (European Central Bank)" + date | ECB statistics, reuse with source credited. [CHECK ON PROVIDER SITE] |
| **FRED** — US Treasury yields, Fed funds, spreads, mortgage rate | Already stored | `/markets/rates` | Existing series | "FRED" + date | US government data, public domain (Confirmed in DATA-LICENCES.md) |
| **FRED** — EIA Brent, WTI, Henry Hub | Already stored | `/markets/commodities` | Existing series | "FRED (EIA)" + date | US government data, public domain |
| **World Bank** open data | GDP, growth, inflation, unemployment (ILO estimate), current account for US, euro area, UK, China, India, Japan and the six GCC economies | `/data/economy`, `/markets/gcc` | Macro job | "World Bank" + year | CC BY 4.0, attribution required (shown on every row) |
| **Finnhub** calendars | Earnings dates, consensus EPS, reported EPS (past week), US IPOs | `/data/calendar` (+ `.ics`), `/data/earnings`, `/data/ipos`, quote pages | Macro job, stored in KV and `snapshots` | "Finnhub" + time checked | Free tier. Commercial display [CHECK ON PROVIDER SITE] (as in DATA-LICENCES.md) |
| **CoinGecko** | Prices of the 18 coins Mizaan tracks | `/markets/crypto` | Quotes job | "CoinGecko" + time | Attribution required on the free API. [CHECK ON PROVIDER SITE] |
| **Finnhub** quotes for proxies (UUP, GLD) | Fund prices standing in for the dollar index and gold | `/markets/fx`, `/markets/commodities` | Quotes job | "ETF proxy" + "Finnhub" + time | As Finnhub above |
| **FMP** fundamentals | Latest stored P/E and dividend yield | Screener filters | Existing fundamentals job | Note under the filters | As FMP in DATA-LICENCES.md |
| **Official currency pegs** (`content/gcc-pegs.ts`) | Fixed USD rates of the Gulf currencies | `/markets/fx`, `/markets/gcc` | Authored reference data, with the authority and review date | Central bank name + "official peg" | Public policy facts |

## Shown as gaps (no figure, reason stated)

| Item | Reason |
|---|---|
| Gulf index levels, breadth, gainers/losers (QE, TASI, ADX, DFM, Kuwait, Bahrain, MSX 30) | Needs a licensed exchange feed. Options and costs: [`GCC-DATA-PROVIDERS.md`](GCC-DATA-PROVIDERS.md). Owner decision with cost required. |
| Gulf IPO tracker, Gulf earnings dates | Needs exchange disclosure feeds Mizaan does not take yet |
| Economic release calendar with consensus | Needs a licensed calendar |
| Gold spot, silver, daily TTF and LNG spot | No free source Mizaan can display; monthly averages shown instead |
| BoE, BoJ and other policy rates; SAIBOR, EIBOR, QIBOR | No free source Mizaan can display |
| DXY level | No free source; the UUP fund is shown as an ETF proxy |
| PMIs | Licensed (S&P Global); not shown |
| Bitcoin dominance | Not collected yet |
| 52-week-range screener filter, income statements | Not built in Phase 2; stored data does not yet cover them for all names |

## Checking the series ids

The build sandbox cannot reach FRED or the World Bank. Every new series id is
checked from the GitHub Actions runner by `scripts/probe-data-series.ts`
(step "v3 Phase 2 data series" in `.github/workflows/probe-sources.yml`), which
prints the number of observations and the latest one for each. Ids that return
nothing are removed before the flag is switched on.
