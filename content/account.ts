/**
 * Mizaan 2.0 §10.1–10.2: what an account can hold. One place, read by the
 * account page, the APIs and the alert job.
 */

/** Newsletter lists a reader can choose (§10.1). `live` = sent today. */
export const NEWSLETTERS = [
  { id: "morning", name: "Morning Brief", live: true },
  { id: "evening", name: "Evening Wrap", live: false },
  { id: "weekly", name: "Weekly Outlook", live: false },
  { id: "gcc", name: "GCC Daily", live: false },
  { id: "deals", name: "Deals Weekly", live: false },
] as const;
export type NewsletterId = (typeof NEWSLETTERS)[number]["id"];

/** The one list a free account has (§10.2). */
export const DEFAULT_LIST = "Watchlist";
/** Lists and symbols a paid plan may hold — "unlimited", with a sane ceiling. */
export const PAID_MAX_LISTS = 20;
export const PAID_MAX_SYMBOLS = 200;
/** Alerts a free account may keep; paid plans have PAID_MAX_ALERTS. */
export const FREE_ALERTS = 3;
export const PAID_MAX_ALERTS = 100;

/** Price-alert thresholds offered, as an absolute daily move in percent. */
export const PRICE_THRESHOLDS = [2, 3, 5, 10] as const;
