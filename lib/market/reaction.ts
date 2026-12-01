/**
 * "Market reaction" on stories (global repositioning §4.4). Detects which
 * market benchmarks a story's headline and summary name — indices, oil, gold,
 * yields, currencies, crypto — and maps each to a Markets Now row
 * (content/markets-now.ts), whose stored value is then shown beside the story.
 * Company tickers keep their existing extraction and chips; this adds the
 * market-level instruments. Deterministic, like every other tag (no model).
 *
 * Applied only in financial sections, so a sports "gold medal" never shows
 * the gold price.
 */
export const REACTION_PATTERNS: readonly { key: string; patterns: RegExp[] }[] = [
  {
    key: "SPY",
    patterns: [/\bS&P\b/, /\bWall Street\b/, /\bU\.?S\.? (stocks|shares|equities)\b/i],
  },
  { key: "DIA", patterns: [/\bDow\b/] },
  { key: "QQQ", patterns: [/\bNasdaq\b/] },
  { key: "IWM", patterns: [/\bRussell 2000\b/, /\bsmall[- ]caps?\b/i] },
  { key: "EWU", patterns: [/\bFTSE\b/, /\b(UK|British|London) (stocks|shares)\b/i] },
  { key: "EWG", patterns: [/\bDAX\b/, /\bGerman (stocks|shares)\b/i] },
  { key: "EWJ", patterns: [/\bNikkei\b/, /\bJapanese (stocks|shares)\b/i] },
  { key: "EWH", patterns: [/\bHang Seng\b/, /\bHong Kong (stocks|shares)\b/i] },
  { key: "INDA", patterns: [/\bSensex\b/, /\bNifty\b/, /\bIndian (stocks|shares)\b/i] },
  {
    key: "BRENT",
    patterns: [/\bBrent\b/, /\bcrude\b/i, /\boil prices?\b/i, /\bOPEC\+?/],
  },
  { key: "WTI", patterns: [/\bWTI\b/, /\bWest Texas\b/] },
  { key: "NATGAS", patterns: [/\bnatural gas\b/i, /\bLNG\b/] },
  { key: "GLD", patterns: [/\bgold\b/i, /\bbullion\b/i] },
  {
    key: "US10Y",
    // Only US Treasuries: "Treasury bills auction" from another country's
    // treasury must not show the US 10-year yield.
    patterns: [
      /\bU\.?S\.? Treasur(y|ies)\b/,
      /\bTreasury yields?\b/,
      /\b10-year (Treasury|yield)\b/i,
    ],
  },
  { key: "US2Y", patterns: [/\b(2|two)-year (yield|note|Treasury)\b/i] },
  {
    key: "UUP",
    patterns: [/\bdollar index\b/i, /\bU\.?S\.? dollar\b/i, /\bgreenback\b/i],
  },
  { key: "EURUSD", patterns: [/\beuro\b/i, /\bECB\b/, /\bEuropean Central Bank\b/] },
  { key: "GBPUSD", patterns: [/\bsterling\b/i, /\bBank of England\b/] },
  { key: "USDJPY", patterns: [/\byen\b/, /\bBank of Japan\b/, /\bBoJ\b/] },
  { key: "USDINR", patterns: [/\brupee\b/i, /\bReserve Bank of India\b/, /\bRBI\b/] },
  { key: "BTC", patterns: [/\bbitcoin\b/i] },
  { key: "ETH", patterns: [/\bether(eum)?\b/i] },
];

export const REACTION_SECTIONS: ReadonlySet<string> = new Set([
  "markets",
  "economy",
  "crypto",
  "realestate",
  "privateequity",
  "ibanking",
  "venture",
]);

export const MAX_REACTIONS = 4;

/** PURE: Markets Now keys named by the story, in config order, at most MAX_REACTIONS. */
export function mentionedMarkets(
  section: string,
  title: string,
  dek: string | null,
): string[] {
  if (!REACTION_SECTIONS.has(section)) return [];
  const text = `${title}\n${dek ?? ""}`;
  return REACTION_PATTERNS.filter((r) => r.patterns.some((p) => p.test(text)))
    .map((r) => r.key)
    .slice(0, MAX_REACTIONS);
}
