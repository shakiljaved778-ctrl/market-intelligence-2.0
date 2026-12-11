import type { PlanId } from "@/content/plans";

/** Mizaan 2.0 §10.1–10.2: an account as the app sees it. */
export interface Account {
  id: number;
  email: string;
  plan: PlanId;
  newsletters: string[];
  createdAt: string;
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
}
