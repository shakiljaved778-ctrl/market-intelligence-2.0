import { describe, expect, it } from "vitest";
import { JOB_SCHEDULES } from "@/content/job-schedules";
import {
  decideFeedAlert,
  feedAlertText,
  FEED_REALERT_MS,
  lateJobs,
  type JobSeen,
} from "./freshness";

const NOW = Date.parse("2026-12-11T12:00:00Z");
const ago = (min: number) => new Date(NOW - min * 60_000).toISOString();
const ok = (min: number): JobSeen => ({ lastGood: ago(min), lastAny: ago(min) });

function allFresh(): Record<string, JobSeen> {
  return Object.fromEntries(JOB_SCHEDULES.map((s) => [s.job, ok(1)]));
}

describe("late jobs: last good run older than twice the schedule", () => {
  it("nothing is late when every job ran recently", () => {
    expect(lateJobs(JOB_SCHEDULES, allFresh(), NOW, false)).toEqual([]);
  });

  it("ingest (every 30 min) is late after 60 min, not at 60", () => {
    const seen = { ...allFresh(), ingest: ok(60) };
    expect(lateJobs(JOB_SCHEDULES, seen, NOW, false)).toEqual([]);
    const late = lateJobs(JOB_SCHEDULES, { ...seen, ingest: ok(61) }, NOW, false);
    expect(late.map((j) => j.job)).toEqual(["ingest"]);
    expect(late[0]?.limitMin).toBe(60);
  });

  it("quotes use the shorter US-session schedule while the session is open", () => {
    const seen = { ...allFresh(), quotes: ok(45) };
    expect(lateJobs(JOB_SCHEDULES, seen, NOW, false)).toEqual([]);
    expect(lateJobs(JOB_SCHEDULES, seen, NOW, true).map((j) => j.job)).toEqual([
      "quotes",
    ]);
  });

  it("briefing allows the Friday gap; eod is late after two days", () => {
    const seen = {
      ...allFresh(),
      briefing: ok(2 * 24 * 60 + 30),
      eod: ok(2 * 24 * 60 + 1),
    };
    expect(lateJobs(JOB_SCHEDULES, seen, NOW, false).map((j) => j.job)).toEqual([
      "eod",
    ]);
  });

  it("a job that never ran is late; a failing one is marked", () => {
    const seen = {
      ...allFresh(),
      macro: { lastGood: null, lastAny: null },
      cluster: { lastGood: ago(200), lastAny: ago(5) },
    };
    const late = lateJobs(JOB_SCHEDULES, seen, NOW, false);
    expect(late.find((j) => j.job === "macro")).toMatchObject({
      ageMin: null,
      failing: false,
    });
    expect(late.find((j) => j.job === "cluster")).toMatchObject({
      ageMin: 200,
      failing: true,
    });
  });

  it("an optional job is watched only once it has run in the last week", () => {
    const never = { ...allFresh(), alerts: { lastGood: null, lastAny: null } };
    expect(lateJobs(JOB_SCHEDULES, never, NOW, false)).toEqual([]);
    const stopped = { ...allFresh(), alerts: ok(8 * 24 * 60) };
    expect(lateJobs(JOB_SCHEDULES, stopped, NOW, false)).toEqual([]);
    const lagging = { ...allFresh(), alerts: ok(150) };
    expect(lateJobs(JOB_SCHEDULES, lagging, NOW, false).map((j) => j.job)).toEqual([
      "alerts",
    ]);
  });
});

describe("feed alert emails", () => {
  it("emails at once, again after 6 h or when another job joins, then on recovery", () => {
    const a = decideFeedAlert(null, ["ingest"], NOW);
    expect(a.send).toBe("late");
    const b = decideFeedAlert(a.next, ["ingest"], NOW + 60_000);
    expect(b.send).toBeNull();
    const c = decideFeedAlert(b.next, ["ingest", "macro"], NOW + 120_000);
    expect(c.send).toBe("late");
    const d = decideFeedAlert(
      c.next,
      ["ingest", "macro"],
      NOW + 120_000 + FEED_REALERT_MS,
    );
    expect(d.send).toBe("late");
    const e = decideFeedAlert(d.next, [], NOW + 2 * FEED_REALERT_MS);
    expect(e.send).toBe("recovered");
    expect(decideFeedAlert(e.next, [], NOW + 3 * FEED_REALERT_MS).send).toBeNull();
  });

  it("the email names each late job with its age and limit", () => {
    const text = feedAlertText(
      [
        {
          job: "ingest",
          label: "News ingest",
          ageMin: 95,
          limitMin: 60,
          failing: true,
        },
        {
          job: "eod",
          label: "End-of-day job",
          ageMin: null,
          limitMin: 2880,
          failing: false,
        },
      ],
      "2026-12-11T12:00:00.000Z",
    );
    expect(text).toContain(
      "- News ingest (ingest): last good run 95 min ago; limit 60 min; the newest run failed",
    );
    expect(text).toContain(
      "- End-of-day job (eod): no good run recorded; limit 2880 min",
    );
  });
});
