import {
  effectivePlan,
  type Account,
  type AccountStore,
  type Alert,
  type WatchItem,
} from "./types";

/**
 * In-memory account store for the demo build (DEMO_MODE=1) only, so the
 * sign-in → watchlist → alert flow can be exercised end to end without a
 * database. Never used in production (lib/account/store.ts picks it only in
 * demo mode). State lives for the life of the server process.
 */
interface Row extends Account {
  watch: WatchItem[];
}

const users = new Map<number, Row>();
const alerts = new Map<number, Alert>();
let nextUser = 1;
let nextAlert = 1;

function account(r: Row): Account {
  return {
    id: r.id,
    email: r.email,
    plan: effectivePlan(r.plan, r.planUntil),
    newsletters: [...r.newsletters],
    createdAt: r.createdAt,
    planUntil: r.planUntil,
  };
}

export const memoryStore: AccountStore = {
  async upsertUser(email) {
    const e = email.toLowerCase();
    for (const r of users.values())
      if (r.email === e) return { account: account(r), created: false };
    const row: Row = {
      id: nextUser++,
      email: e,
      plan: "free",
      newsletters: [],
      createdAt: new Date().toISOString(),
      planUntil: null,
      watch: [],
    };
    users.set(row.id, row);
    return { account: account(row), created: true };
  },
  async getUser(id) {
    const r = users.get(id);
    return r ? account(r) : null;
  },
  async setNewsletters(id, ids) {
    const r = users.get(id);
    if (r) r.newsletters = [...ids];
  },
  async watchlist(userId) {
    return [...(users.get(userId)?.watch ?? [])];
  },
  async setWatchlist(userId, list, symbols) {
    const r = users.get(userId);
    if (!r) return;
    r.watch = [
      ...r.watch.filter((w) => w.list !== list),
      ...symbols.map((symbol) => ({ list, symbol })),
    ];
  },
  async alerts(userId) {
    return [...alerts.values()].filter((a) => a.userId === userId);
  },
  async allActiveAlerts() {
    return [...alerts.values()].filter((a) => a.active);
  },
  async addAlert(a) {
    const row: Alert = {
      ...a,
      id: nextAlert++,
      active: true,
      createdAt: new Date().toISOString(),
      lastFiredAt: null,
      lastKey: null,
    };
    alerts.set(row.id, row);
    return { ...row };
  },
  async removeAlert(userId, id) {
    const a = alerts.get(id);
    if (!a || a.userId !== userId) return false;
    alerts.delete(id);
    return true;
  },
  async setPlan(id, change) {
    const r = users.get(id);
    if (!r) return;
    r.plan = change.plan;
    r.planUntil = change.until ? change.until.toISOString() : null;
  },
  async markFired(id, key, at) {
    const a = alerts.get(id);
    if (a) {
      a.lastKey = key;
      a.lastFiredAt = at.toISOString();
    }
  },
};
