/**
 * Mizaan 2.0 §11 (WS8): how often each scheduled job should finish a good
 * run, read by the feed freshness monitor (lib/monitor/freshness.ts). A job
 * is late when its last good run is older than TWICE its schedule.
 *
 * `everyMin` is the longest normal gap between runs, from the workflows
 * (.github/workflows/*.yml) and scripts/pipeline-loop.sh. Keep it in step
 * when a schedule changes.
 */
export interface JobSchedule {
  job: string;
  label: string;
  /** The longest normal gap between good runs, in minutes. */
  everyMin: number;
  /** In the US session the gap is shorter (quotes every 15 minutes). */
  usSessionEveryMin?: number;
  /**
   * Watched only once it has run in the last week (a job switched on later,
   * such as the reader alerts behind ALERTS_ENABLED).
   */
  optional?: boolean;
}

export const JOB_SCHEDULES: readonly JobSchedule[] = [
  // pipeline.yml: ingest then cluster every PIPELINE_INTERVAL_MIN (default 30).
  { job: "ingest", label: "News ingest", everyMin: 30 },
  { job: "cluster", label: "Story clustering and ranking", everyMin: 30 },
  // quotes.yml (*/5) and the pipeline loop: 15 min in the US session, else hourly.
  { job: "quotes", label: "Market quotes", everyMin: 60, usSessionEveryMin: 15 },
  // macro.yml: every 6 hours.
  { job: "macro", label: "Macro series (FRED, World Bank)", everyMin: 360 },
  // eod.yml: daily at 22:00 UTC.
  { job: "eod", label: "End-of-day job (history, filings, calendars)", everyMin: 1440 },
  // briefing.yml: Sun–Thu daily, Saturday weekly; no Friday run (48 h gap).
  { job: "briefing", label: "Briefing", everyMin: 2880 },
  // alerts.yml: hourly, only with ALERTS_ENABLED=true.
  { job: "alerts", label: "Reader alerts", everyMin: 60, optional: true },
];
