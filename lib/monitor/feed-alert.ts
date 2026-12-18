import { and, desc, eq, isNotNull, ne } from "drizzle-orm";
import { JOB_SCHEDULES } from "@/content/job-schedules";
import { EDITOR } from "@/lib/author";
import { cacheGet, cachePut } from "@/lib/cache/swr";
import { getDb } from "@/lib/db/client";
import { jobRuns } from "@/lib/db/schema";
import { sessionFor } from "@/lib/format/session";
import { sendEmail } from "@/lib/providers/email";
import {
  decideFeedAlert,
  feedAlertText,
  lateJobs,
  type FeedAlertState,
  type JobSeen,
  type LateJob,
} from "./freshness";

/**
 * Mizaan 2.0 §11 (WS8, flag m2Ws8): email the owner when any scheduled job is
 * later than twice its schedule. Runs with the existing stale-data check
 * (/api/cron/health-alert, every 5 minutes from quotes.yml); uses the same
 * inbox settings (CONTACT_INBOX, CONTACT_FROM). Reads two index lookups per
 * job (job_runs_job_id_idx, migration 0018).
 */
const STATE_KEY = "monitor:feeds:v1";

async function readSeen(): Promise<Record<string, JobSeen> | null> {
  const db = getDb();
  if (!db) return null;
  const out: Record<string, JobSeen> = {};
  for (const { job } of JOB_SCHEDULES) {
    const [good] = await db
      .select({ at: jobRuns.finishedAt })
      .from(jobRuns)
      .where(
        and(
          eq(jobRuns.job, job),
          isNotNull(jobRuns.finishedAt),
          ne(jobRuns.outcome, "error"),
        ),
      )
      .orderBy(desc(jobRuns.id))
      .limit(1);
    const [any] = await db
      .select({ at: jobRuns.startedAt })
      .from(jobRuns)
      .where(eq(jobRuns.job, job))
      .orderBy(desc(jobRuns.id))
      .limit(1);
    out[job] = {
      lastGood: good?.at ? good.at.toISOString() : null,
      lastAny: any?.at ? any.at.toISOString() : null,
    };
  }
  return out;
}

function withinMs<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    p.catch((err: unknown) => {
      console.error("[feed-alert] read failed:", err);
      return null;
    }),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

export async function runFeedAlert(now: Date = new Date()): Promise<{
  checked: boolean;
  late: LateJob[];
  sent: "late" | "recovered" | null;
  delivered: boolean;
}> {
  const seen = await withinMs(readSeen(), 5000);
  // No answer from the database is the stale-data alert's job (lib/health-alert.ts).
  if (!seen) return { checked: false, late: [], sent: null, delivered: false };
  const open = sessionFor("NASDAQ", now).state === "open";
  const late = lateJobs(JOB_SCHEDULES, seen, now.getTime(), open);
  const prev = await cacheGet<FeedAlertState>(STATE_KEY);
  const { send, next } = decideFeedAlert(
    prev,
    late.map((j) => j.job),
    now.getTime(),
  );
  let delivered = false;
  if (send) {
    const to = process.env.CONTACT_INBOX ?? EDITOR.email;
    const from = process.env.CONTACT_FROM ?? "Mizaan Alerts <contact@mizaan.tech>";
    const outcome = await sendEmail(
      send === "late"
        ? {
            to,
            from,
            subject: `Mizaan: ${late.length} scheduled job${late.length === 1 ? "" : "s"} late`,
            text: feedAlertText(late, now.toISOString()),
          }
        : {
            to,
            from,
            subject: "Mizaan: scheduled jobs back on time",
            text: `Checked at ${now.toISOString()}. Every scheduled job is within twice its schedule again.`,
          },
    );
    delivered = outcome === "sent" || outcome === "outbox";
  }
  // Keep the previous state when an email failed, so it is tried again.
  if (!send || delivered) await cachePut(STATE_KEY, 30 * 24 * 3600, next);
  return { checked: true, late, sent: send, delivered };
}
