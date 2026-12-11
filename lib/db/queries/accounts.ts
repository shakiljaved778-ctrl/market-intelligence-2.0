import { and, eq, sql } from "drizzle-orm";
import type { PlanId } from "@/content/plans";
import { getDb } from "@/lib/db/client";
import { alerts, users, watchlistItems } from "@/lib/db/schema";
import {
  effectivePlan,
  type Account,
  type AccountStore,
  type Alert,
} from "@/lib/account/types";

/**
 * Mizaan 2.0 §10.1–10.2: the Postgres account store (tables from migration
 * 0016_accounts). Every function needs the database; callers check
 * `isDbConfigured()` through lib/account/store.ts first.
 */
function db() {
  const d = getDb();
  if (!d) throw new Error("accounts need POSTGRES_URL");
  return d;
}

const PLANS: readonly PlanId[] = ["free", "pro", "proplus", "institutional"];

function toAccount(r: typeof users.$inferSelect): Account {
  const stored: PlanId = PLANS.includes(r.plan as PlanId) ? (r.plan as PlanId) : "free";
  const planUntil = r.planUntil ? r.planUntil.toISOString() : null;
  return {
    id: r.id,
    email: r.email,
    plan: effectivePlan(stored, planUntil),
    newsletters: Array.isArray(r.newsletters) ? r.newsletters : [],
    createdAt: r.createdAt.toISOString(),
    planUntil,
  };
}

function toAlert(r: typeof alerts.$inferSelect): Alert {
  return {
    id: r.id,
    userId: r.userId,
    kind: r.kind,
    target: r.target,
    thresholdPct: r.thresholdPct,
    active: r.active,
    createdAt: r.createdAt.toISOString(),
    lastFiredAt: r.lastFiredAt ? r.lastFiredAt.toISOString() : null,
    lastKey: r.lastKey,
  };
}

export const dbAccountStore: AccountStore = {
  async upsertUser(email) {
    const e = email.toLowerCase();
    const inserted = await db()
      .insert(users)
      .values({ email: e, lastLoginAt: new Date() })
      .onConflictDoNothing({ target: users.email })
      .returning();
    if (inserted[0]) return { account: toAccount(inserted[0]), created: true };
    const [row] = await db()
      .update(users)
      .set({ lastLoginAt: new Date() })
      .where(eq(users.email, e))
      .returning();
    if (!row) throw new Error("account not found after conflict");
    return { account: toAccount(row), created: false };
  },
  async getUser(id) {
    const [row] = await db().select().from(users).where(eq(users.id, id)).limit(1);
    return row ? toAccount(row) : null;
  },
  async setNewsletters(id, ids) {
    await db().update(users).set({ newsletters: ids }).where(eq(users.id, id));
  },
  async watchlist(userId) {
    const rows = await db()
      .select({ list: watchlistItems.list, symbol: watchlistItems.symbol })
      .from(watchlistItems)
      .where(eq(watchlistItems.userId, userId))
      .orderBy(watchlistItems.list, watchlistItems.addedAt);
    return rows;
  },
  async setWatchlist(userId, list, symbols) {
    await db().transaction(async (tx) => {
      await tx
        .delete(watchlistItems)
        .where(and(eq(watchlistItems.userId, userId), eq(watchlistItems.list, list)));
      if (symbols.length > 0) {
        const now = Date.now();
        await tx.insert(watchlistItems).values(
          // Keep the reader's order: later symbols get later timestamps.
          symbols.map((symbol, i) => ({
            userId,
            list,
            symbol,
            addedAt: new Date(now + i),
          })),
        );
      }
    });
  },
  async alerts(userId) {
    const rows = await db()
      .select()
      .from(alerts)
      .where(eq(alerts.userId, userId))
      .orderBy(alerts.createdAt);
    return rows.map(toAlert);
  },
  async allActiveAlerts() {
    const rows = await db().select().from(alerts).where(eq(alerts.active, true));
    return rows.map(toAlert);
  },
  async addAlert(a) {
    const [row] = await db()
      .insert(alerts)
      .values({
        userId: a.userId,
        kind: a.kind,
        target: a.target,
        thresholdPct: a.thresholdPct,
      })
      .returning();
    if (!row) throw new Error("alert not stored");
    return toAlert(row);
  },
  async removeAlert(userId, id) {
    const rows = await db()
      .delete(alerts)
      .where(and(eq(alerts.id, id), eq(alerts.userId, userId)))
      .returning({ id: alerts.id });
    return rows.length > 0;
  },
  async setPlan(id, change) {
    await db()
      .update(users)
      .set({
        plan: change.plan,
        planUntil: change.until,
        planSource: change.source,
        billingRef: change.ref,
      })
      .where(eq(users.id, id));
  },
  async markFired(id, key, at) {
    await db()
      .update(alerts)
      .set({ lastKey: key, lastFiredAt: at })
      .where(eq(alerts.id, id));
  },
};

/** Stories from an SEC source tagged `symbol`, newest first (filing alerts). */
export async function dbFilingStories(
  symbol: string,
  since: Date,
): Promise<{ slug: string; title: string; eventTime: string }[]> {
  const rows = await db().execute<{
    slug: string;
    title: string;
    event_time: Date | string;
  }>(sql`
    select distinct c.slug, c.title, c.event_time
    from clusters c
    join cluster_articles ca on ca.cluster_id = c.id
    join articles a on a.id = ca.article_id
    join sources s on s.id = a.source_id
    where c.tickers @> array[${symbol}]::text[]
      and s.slug like 'sec-%'
      and c.event_time > ${since}
    order by c.event_time desc
    limit 5`);
  return [...rows].map((r) => ({
    slug: r.slug,
    title: r.title,
    eventTime: new Date(r.event_time).toISOString(),
  }));
}
