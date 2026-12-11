import type { JobSchedule } from "@/content/job-schedules";

/**
 * Mizaan 2.0 §11 (WS8): which scheduled jobs are late — last good run older
 * than twice the schedule — and when to email about it. PURE.
 */

export interface JobSeen {
  /** Newest finished run that was not an error (ISO), or null. */
  lastGood: string | null;
  /** Newest run of any outcome (ISO), or null. */
  lastAny: string | null;
}

export interface LateJob {
  job: string;
  label: string;
  /** Minutes since the last good run; null when there is none. */
  ageMin: number | null;
  limitMin: number;
  /** The newest run failed (its error is in the job log). */
  failing: boolean;
}

const WEEK_MS = 7 * 24 * 3600 * 1000;

export function lateJobs(
  schedules: readonly JobSchedule[],
  seen: Record<string, JobSeen>,
  now: number,
  usSessionOpen: boolean,
): LateJob[] {
  const out: LateJob[] = [];
  for (const s of schedules) {
    const r = seen[s.job] ?? { lastGood: null, lastAny: null };
    if (s.optional && !(r.lastAny && now - Date.parse(r.lastAny) < WEEK_MS)) continue;
    const every =
      usSessionOpen && s.usSessionEveryMin ? s.usSessionEveryMin : s.everyMin;
    const limitMin = 2 * every;
    const ageMin = r.lastGood
      ? Math.floor((now - Date.parse(r.lastGood)) / 60_000)
      : null;
    if (ageMin !== null && ageMin <= limitMin) continue;
    const failing =
      r.lastAny !== null &&
      (r.lastGood === null || Date.parse(r.lastAny) > Date.parse(r.lastGood));
    out.push({ job: s.job, label: s.label, ageMin, limitMin, failing });
  }
  return out;
}

export interface FeedAlertState {
  /** Jobs that were late at the last check. */
  late: string[];
  /** When the open alert was sent, or null when none is open. */
  alertedAt: number | null;
}

export const FEED_REALERT_MS = 6 * 3600 * 1000;

/**
 * Email when a job becomes late (at once), again every 6 hours while any is
 * late or when another job joins, and once when all are back on time.
 */
export function decideFeedAlert(
  prev: FeedAlertState | null,
  late: string[],
  now: number,
): { send: "late" | "recovered" | null; next: FeedAlertState } {
  const alertedAt = prev?.alertedAt ?? null;
  const sorted = [...late].sort();
  if (sorted.length > 0) {
    const joined = sorted.some((j) => !(prev?.late ?? []).includes(j));
    const due = alertedAt === null || now - alertedAt >= FEED_REALERT_MS;
    if (joined || due) return { send: "late", next: { late: sorted, alertedAt: now } };
    return { send: null, next: { late: sorted, alertedAt } };
  }
  if (alertedAt !== null)
    return { send: "recovered", next: { late: [], alertedAt: null } };
  return { send: null, next: { late: [], alertedAt: null } };
}

function age(min: number | null): string {
  if (min === null) return "no good run recorded";
  if (min < 120) return `last good run ${min} min ago`;
  if (min < 48 * 60) return `last good run ${Math.round(min / 60)} h ago`;
  return `last good run ${Math.round(min / 1440)} days ago`;
}

/** The alert email's text. */
export function feedAlertText(late: LateJob[], checkedAt: string): string {
  return [
    `Checked at ${checkedAt}. These scheduled jobs are later than twice their schedule:`,
    "",
    ...late.map(
      (j) =>
        `- ${j.label} (${j.job}): ${age(j.ageMin)}; limit ${j.limitMin} min` +
        (j.failing ? "; the newest run failed (see job_runs)" : ""),
    ),
    "",
    "Check the GitHub Actions runs (pipeline, quotes, macro, eod) and /api/health.",
  ].join("\n");
}
