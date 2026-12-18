/**
 * Mizaan plans (master prompt §10.3). Features are what the code checks with
 * `can()`; prices are the owner's to set — null shows "Price to be announced",
 * never an invented figure. Nothing here charges anyone: payments are an
 * adapter with no provider configured (WS7 part 3).
 */
export type PlanId = "free" | "pro" | "proplus" | "institutional";

export type Feature =
  | "watchlist.unlimited"
  | "alerts"
  | "screener.csv"
  | "ask.pro"
  | "ads.hidden"
  | "newsletters.all";

export interface Plan {
  id: PlanId;
  name: string;
  /** Monthly price in USD; null until the owner sets it. */
  priceUsdMonthly: number | null;
  summary: string;
  features: readonly Feature[];
  /** Shown on /pricing, in order. */
  points: readonly string[];
}

export const PLANS: readonly Plan[] = [
  {
    id: "free",
    name: "Free",
    priceUsdMonthly: 0,
    summary: "Ranked news, market data with sources, and the Morning Brief.",
    features: [],
    points: [
      "Every story, ranked, with its sources",
      "Markets, quotes and charts with source and time",
      "One watchlist of up to 10 symbols",
      "Up to 3 email alerts",
      "Ask Mizaan: 5 questions a day",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    priceUsdMonthly: null,
    summary: "For professionals who follow markets every day.",
    features: [
      "watchlist.unlimited",
      "alerts",
      "screener.csv",
      "ask.pro",
      "ads.hidden",
      "newsletters.all",
    ],
    points: [
      "Unlimited watchlists",
      "Up to 100 price, news and filing alerts by email",
      "Screener CSV export",
      "Ask Mizaan: 30 questions a day",
      "No advertising",
      "Every newsletter",
    ],
  },
  {
    id: "proplus",
    name: "Pro+",
    priceUsdMonthly: null,
    summary: "Pro, plus deeper data as Mizaan adds it.",
    features: [
      "watchlist.unlimited",
      "alerts",
      "screener.csv",
      "ask.pro",
      "ads.hidden",
      "newsletters.all",
    ],
    points: ["Everything in Pro", "New data products first"],
  },
  {
    id: "institutional",
    name: "Institutional",
    priceUsdMonthly: null,
    summary: "Teams and firms: seats, invoicing and licensing.",
    features: [
      "watchlist.unlimited",
      "alerts",
      "screener.csv",
      "ask.pro",
      "ads.hidden",
      "newsletters.all",
    ],
    points: ["Everything in Pro+", "Team seats and invoicing", "Contact us for terms"],
  },
];

export const FREE_WATCHLIST_SYMBOLS = 10;
