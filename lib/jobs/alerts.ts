import {
  alertEmail,
  evaluateAlert,
  type Firing,
  type PriceFact,
  type StoryFact,
} from "@/lib/account/alerts";
import { accountStore } from "@/lib/account/store";
import { isDbConfigured } from "@/lib/db/client";
import { flag } from "@/lib/flags";
import { getQuote } from "@/lib/market/service";
import { sendEmail } from "@/lib/providers/email";
import { SITE_URL } from "@/lib/site";
import type { JobSummary } from "./job-runs";

/**
 * Mizaan 2.0 §10.2: check every active alert once and email what fired — one
 * email per reader per run. Reads only stored data (quotes, stories); never
 * calls a market vendor. Skipped while `m2Accounts` is off.
 */
export async function alertsTask(): Promise<JobSummary> {
  if (!flag("m2Accounts"))
    return { itemsIn: 0, itemsOut: 0, detail: { skipped: "flag off" } };
  const store = await accountStore();
  if (!store)
    return { itemsIn: 0, itemsOut: 0, detail: { skipped: "no account store" } };
  const active = await store.allActiveAlerts();

  const prices = new Map<string, PriceFact | null>();
  const stories = new Map<string, StoryFact[]>();
  for (const a of active) {
    if (a.kind === "price") {
      if (prices.has(a.target)) continue;
      const q = await getQuote(a.target);
      prices.set(
        a.target,
        q.value && q.source && q.asOf
          ? {
              symbol: a.target,
              changePct: q.value.changePct,
              priceUsd: q.value.priceUsd,
              source: q.source,
              asOf: q.asOf,
            }
          : null,
      );
      continue;
    }
    const key = `${a.kind}:${a.target}`;
    if (stories.has(key) || !isDbConfigured()) continue;
    if (a.kind === "news") {
      const { dbStoriesForEntity } = await import("@/lib/db/queries/entities");
      const rows = await dbStoriesForEntity(a.target, 10);
      stories.set(
        key,
        rows.map((r) => ({
          slug: r.storySlug,
          title: r.title,
          eventTime: r.eventTime,
        })),
      );
    } else {
      const { dbFilingStories } = await import("@/lib/db/queries/accounts");
      const from = new Date(Date.now() - 7 * 24 * 3600 * 1000);
      stories.set(key, await dbFilingStories(a.target, from).catch(() => []));
    }
  }

  const byUser = new Map<number, Firing[]>();
  for (const a of active) {
    const f = evaluateAlert(a, {
      price: a.kind === "price" ? prices.get(a.target) : null,
      stories: stories.get(`${a.kind}:${a.target}`),
    });
    if (f) byUser.set(f.userId, [...(byUser.get(f.userId) ?? []), f]);
  }

  let sent = 0;
  let failed = 0;
  const now = new Date();
  for (const [userId, firings] of byUser) {
    const user = await store.getUser(userId);
    if (!user) continue;
    const outcome = await sendEmail({
      to: user.email,
      ...alertEmail(firings, SITE_URL),
    });
    if (outcome === "sent" || outcome === "outbox") {
      sent += 1;
      for (const f of firings) await store.markFired(f.alertId, f.key, now);
    } else {
      failed += 1;
    }
  }
  return {
    itemsIn: active.length,
    itemsOut: sent,
    outcome: failed === 0 ? "ok" : sent > 0 ? "partial" : "error",
    detail: { alerts: active.length, readers: byUser.size, emails: sent, failed },
  };
}
