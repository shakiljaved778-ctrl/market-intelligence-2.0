/**
 * Front page enhancement 7.1 (m3Funds): the ETF desk's tabs. Each entry is a
 * US-listed fund (or, under "Private markets", a listed asset manager's
 * share), with what it holds in plain words. Prices and returns are computed
 * from stored daily closes. Fees and assets are not shown: they would come
 * from one reviewed facts file, each with the issuer's link and an "as of"
 * date, once the owner has had them checked. Information only.
 */
import { SECTOR_FUNDS } from "@/content/funds";
import { SHARIA_FUNDS } from "@/content/sharia-funds";

export interface DeskFund {
  symbol: string;
  /** What the fund holds, in plain words. */
  holds: string;
}

export interface DeskTab {
  id: string;
  label: string;
  funds: readonly DeskFund[];
}

export const ETF_TABS: readonly DeskTab[] = [
  {
    id: "core",
    label: "Core",
    funds: [
      { symbol: "SPY", holds: "500 large US companies (S&P 500)" },
      { symbol: "VOO", holds: "500 large US companies (S&P 500)" },
      {
        symbol: "QQQ",
        holds: "100 of the largest Nasdaq-listed non-financial companies",
      },
      { symbol: "DIA", holds: "The 30 Dow Jones industrial companies" },
      { symbol: "VTI", holds: "The whole US stock market" },
      {
        symbol: "EFA",
        holds: "Large companies in developed markets outside North America",
      },
      { symbol: "EEM", holds: "Large companies in emerging markets" },
    ],
  },
  {
    id: "size",
    label: "Large, mid and small cap",
    funds: [
      { symbol: "SPY", holds: "Large US companies (S&P 500)" },
      { symbol: "MDY", holds: "Mid-sized US companies (S&P MidCap 400)" },
      { symbol: "IJH", holds: "Mid-sized US companies (S&P MidCap 400)" },
      { symbol: "IWM", holds: "Small US companies (Russell 2000)" },
    ],
  },
  {
    id: "sectors",
    label: "Sectors",
    funds: SECTOR_FUNDS.map((f) => ({
      symbol: f.symbol,
      holds: `US ${f.label.toLowerCase()} companies in the S&P 500`,
    })),
  },
  {
    id: "chips",
    label: "AI and chips",
    funds: [
      {
        symbol: "SMH",
        holds: "About 25 of the largest chipmakers and chip-equipment firms",
      },
      { symbol: "SOXX", holds: "About 30 US-listed semiconductor companies" },
      { symbol: "BOTZ", holds: "Companies in robotics and artificial intelligence" },
    ],
  },
  {
    id: "bonds",
    label: "Bonds",
    funds: [
      { symbol: "AGG", holds: "US investment-grade bonds of all kinds" },
      { symbol: "TLT", holds: "US Treasury bonds maturing in more than 20 years" },
      { symbol: "IEF", holds: "US Treasury bonds maturing in 7 to 10 years" },
      { symbol: "LQD", holds: "US investment-grade corporate bonds" },
      {
        symbol: "HYG",
        holds: "US high-yield (below investment-grade) corporate bonds",
      },
    ],
  },
  {
    id: "commodities",
    label: "Commodities",
    funds: [
      { symbol: "GLD", holds: "Gold bullion held in vaults" },
      { symbol: "SLV", holds: "Silver bullion held in vaults" },
      { symbol: "USO", holds: "Near-dated WTI crude oil futures" },
    ],
  },
  {
    id: "gulf",
    label: "Gulf",
    funds: [
      { symbol: "QAT", holds: "Qatar-listed companies (MSCI Qatar)" },
      { symbol: "KSA", holds: "Saudi-listed companies (MSCI Saudi Arabia)" },
      { symbol: "UAE", holds: "UAE-listed companies (MSCI UAE)" },
    ],
  },
  {
    id: "private",
    label: "Private markets",
    funds: [
      { symbol: "PSP", holds: "Listed private-equity firms and investment companies" },
      { symbol: "BX", holds: "Blackstone: a listed asset manager (share, not a fund)" },
      { symbol: "KKR", holds: "KKR: a listed asset manager (share, not a fund)" },
      { symbol: "APO", holds: "Apollo Global Management (share, not a fund)" },
      { symbol: "CG", holds: "The Carlyle Group (share, not a fund)" },
    ],
  },
  {
    // Shown only with m3Sharia on (lib/market/funds-read.ts).
    id: "sharia",
    label: "Sharia",
    funds: SHARIA_FUNDS.map((f) => ({
      symbol: f.symbol,
      holds: `${f.assetType} · described as Sharia-compliant by its issuer`,
    })),
  },
];

/** Every symbol on the desk, once, in tab order. */
export function etfDeskSymbols(): string[] {
  return [...new Set(ETF_TABS.flatMap((t) => t.funds.map((f) => f.symbol)))];
}
