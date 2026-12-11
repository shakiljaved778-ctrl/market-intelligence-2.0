import type { PlanId } from "@/content/plans";

/** The plan in force: a paid plan past its end date reads as Free. PURE. */
export function effectivePlan(
  plan: PlanId,
  until: string | null,
  now = Date.now(),
): PlanId {
  return until && Date.parse(until) <= now ? "free" : plan;
}

/** Mizaan 2.0 §10.1–10.2: an account as the app sees it. */
export interface Account {
  id: number;
  email: string;
  plan: PlanId;
  newsletters: string[];
  createdAt: string;
  /** When a paid plan ends (one-off payments); null = no end date. */
  planUntil: string | null;
}

/** Who changed a plan, and their reference (WS7 part 3). */
export interface PlanChange {
  plan: PlanId;
  until: Date | null;
  source: "stripe" | "myfatoorah" | "operator";
  ref: string | null;
}

export interface WatchItem {
  list: string;
  symbol: string;
}

export type AlertKind = "price" | "news" | "filing";

export interface Alert {
  id: number;
  userId: number;
  kind: AlertKind;
  target: string;
  thresholdPct: number | null;
  active: boolean;
  createdAt: string;
  lastFiredAt: string | null;
  lastKey: string | null;
}

/** Storage for accounts. Postgres in production; memory in the demo build. */
export interface AccountStore {
  /** Find or create the account for `email`; `created` is true when new. */
  upsertUser(email: string): Promise<{ account: Account; created: boolean }>;
  getUser(id: number): Promise<Account | null>;
  setNewsletters(id: number, ids: string[]): Promise<void>;
  watchlist(userId: number): Promise<WatchItem[]>;
  setWatchlist(userId: number, list: string, symbols: string[]): Promise<void>;
  alerts(userId: number): Promise<Alert[]>;
  allActiveAlerts(): Promise<Alert[]>;
  addAlert(
    a: Omit<Alert, "id" | "createdAt" | "lastFiredAt" | "lastKey" | "active">,
  ): Promise<Alert>;
  removeAlert(userId: number, id: number): Promise<boolean>;
  markFired(id: number, key: string, at: Date): Promise<void>;
  setPlan(id: number, change: PlanChange): Promise<void>;
}
