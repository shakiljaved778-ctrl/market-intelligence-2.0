/**
 * The market strip's markets, in order (Mizaan 2.0, master prompt §6.7):
 * S&P 500, Nasdaq 100, Dow, then the UK, Germany and Japan (via their MSCI
 * country funds: no free source carries the FTSE 100, DAX or Nikkei 225
 * levels, and a country fund is named by its country), Brent, WTI, gold,
 * Bitcoin, the US 10-year yield, EUR/USD and USD/QAR. Keys of
 * content/markets-now.ts items.
 */
export const STRIP_KEYS = [
  "SPY",
  "QQQ",
  "DIA",
  "EWU",
  "EWG",
  "EWJ",
  "BRENT",
  "WTI",
  "GLD",
  "BTC",
  "US10Y",
  "EURUSD",
  "USDQAR",
] as const;
