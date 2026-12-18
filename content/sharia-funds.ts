/**
 * Front page enhancement 8.1 (m3Sharia): Sharia-compliant funds and what
 * their ISSUERS' OWN PAGES say about them. Every fact here was read on the
 * issuer's page (front page enhancement probe, GitHub Actions run
 * 50315078150, 18 Dec 2026) and is shown with that link and date. Mizaan gives
 * no verdict of its own: the label is "Described as Sharia-compliant by its
 * issuer".
 *
 * Fees and the named Sharia supervisory board are NOT shown yet: they were not
 * in the text the probe read, and must be checked on the issuer's page (or
 * prospectus) before they are added. HLAL and UMMA (Wahed) are held back: the
 * issuer's site could not be read from the runner (blocked), so nothing about
 * them is shown until it can be checked. Their prices are still collected.
 */
export interface ShariaFund {
  symbol: string;
  name: string;
  assetType: string;
  /** The index the issuer says the fund tracks. */
  index: string;
  /** What the issuer's page says about the Sharia standard it follows. */
  issuerSays: string;
  issuerUrl: string;
  checkedOn: string;
}

const CHECKED = "2026-12-18";

export const SHARIA_FUNDS: readonly ShariaFund[] = [
  {
    symbol: "SPUS",
    name: "SP Funds S&P 500 Sharia Industry Exclusions ETF",
    assetType: "US shares",
    index: "S&P 500 Sharia Industry Exclusions Index (about 200 S&P 500 stocks)",
    issuerSays: "Screens out prohibited industries; debt to market value below 30%",
    issuerUrl: "https://www.sp-funds.com/spus/",
    checkedOn: CHECKED,
  },
  {
    symbol: "SPWO",
    name: "SP Funds S&P World ETF",
    assetType: "Shares outside the US",
    index: "S&P developed (ex-US) and emerging markets 50/50 Shariah index (SPDUESUT)",
    issuerSays: "Follows AAOIFI guidelines",
    issuerUrl: "https://www.sp-funds.com/spwo/",
    checkedOn: CHECKED,
  },
  {
    symbol: "SPSK",
    name: "SP Funds Dow Jones Global Sukuk ETF",
    assetType: "Sukuk",
    index: "Dow Jones Sukuk Total Return Index (ex-Reinvestment)",
    issuerSays: "Aligns with AAOIFI guidelines",
    issuerUrl: "https://www.sp-funds.com/spsk/",
    checkedOn: CHECKED,
  },
  {
    symbol: "SPRE",
    name: "SP Funds S&P Global REIT Sharia ETF",
    assetType: "Property (REITs)",
    index: "S&P Global All Equity REIT Shariah Capped Index",
    issuerSays: "Screens activity, debt, income and cash levels",
    issuerUrl: "https://www.sp-funds.com/spre/",
    checkedOn: CHECKED,
  },
  {
    symbol: "SPTE",
    name: "SP Funds S&P Global Technology ETF",
    assetType: "Technology shares",
    index: "S&P Global 1200 Shariah Information Technology (Sector) Capped Index",
    issuerSays: "Structured in accordance with AAOIFI principles",
    issuerUrl: "https://www.sp-funds.com/spte/",
    checkedOn: CHECKED,
  },
  {
    symbol: "MNZL",
    name: "Manzil Russell Shariah US Broad Based ETF",
    assetType: "US shares",
    index: "Custom index built on the Russell IdealRatings 1000 Islamic Index",
    issuerSays: "Meets AAOIFI standards",
    issuerUrl: "https://manzilfunds.com/",
    checkedOn: CHECKED,
  },
];

/** Sharia funds whose prices the EOD job keeps (shown or held back). */
export const SHARIA_HISTORY_SYMBOLS: readonly string[] = [
  ...SHARIA_FUNDS.map((f) => f.symbol),
  "HLAL",
  "UMMA",
];
