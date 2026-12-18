/**
 * Ticker tagging needs an entity match (Mizaan 2.0, master prompt 5.4; audit
 * #6). PURE. A ticker stays on a story only when its main report names the
 * company, and a company whose name is also an ordinary word (Amazon the
 * river, Apple the fruit, Shell, Target, Visa…) counts only with the ticker
 * itself or a corporate context in the same text. The NASA rover story lost
 * AMZN this way; the SEC enforcement story no longer inherits the AMD and ADBE
 * filings that were clustered with it, because only the main report counts.
 */
const AMBIGUOUS: Record<string, RegExp> = {
  AMZN: /\bamazon\b/i,
  AAPL: /\bapple\b/i,
  SHEL: /\bshell\b/i,
  V: /\bvisa\b/i,
  TGT: /\btarget\b/i,
  META: /\bmeta\b/i,
  ORCL: /\boracle\b/i,
  F: /\bford\b/i,
  GOOGL: /\balphabet\b/i,
  NKE: /\bnike\b/i,
  SNAP: /\bsnap\b/i,
  SQ: /\bsquare\b/i,
  BLK: /\bblackrock\b/i,
};

const CORPORATE =
  /\b(inc|corp|corporation|co\.|company|companies|shares?|stocks?|stake|investors?|ceo|chief executive|earnings|revenue|profits?|quarter(ly)?|deal|acquir\w*|merger|nasdaq|nyse|s&p|\.com|aws|iphone|prime video|ipo|listing|valuation|market cap)\b/i;

export function confirmedTickers(text: string, tickers: readonly string[]): string[] {
  return tickers.filter((t) => {
    const name = AMBIGUOUS[t];
    if (!name) return true;
    if (new RegExp(`(?<![A-Za-z])\\$?${t}(?![A-Za-z])`).test(text)) return true;
    return name.test(text) && CORPORATE.test(text);
  });
}
