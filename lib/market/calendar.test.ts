import { afterEach, describe, expect, it, vi } from "vitest";
import { earningsForUniverse, iposInWindow } from "./calendar";

const NOW = Date.parse("2026-11-28T09:00:00Z");

describe("calendars (brief §5)", () => {
  it("keeps upcoming earnings for names in the universe only, soonest first", () => {
    const rows = [
      { date: "2026-12-10", symbol: "ORCL" },
      { date: "2026-12-02", symbol: "CRM" },
      { date: "2026-12-03", symbol: "ZZZZ" },
      { date: "2026-11-20", symbol: "NVDA" },
    ];
    const out = earningsForUniverse(rows, new Set(["ORCL", "CRM", "NVDA"]), NOW);
    expect(out.map((r) => r.symbol)).toEqual(["CRM", "ORCL"]);
  });

  it("keeps IPOs from the past week and the next month, newest first", () => {
    const rows = [
      { date: "2026-11-19", name: "Anthropic", symbol: "ANT" },
      { date: "2026-11-25", name: "A Co", symbol: "ACO" },
      { date: "2026-12-15", name: "B Co", symbol: "BCO" },
      { date: "2027-02-01", name: "C Co", symbol: "CCO" },
    ];
    expect(iposInWindow(rows, NOW).map((r) => r.symbol)).toEqual(["BCO", "ACO"]);
  });
});

describe("readCalendars durable fallback (v3 L8)", () => {
  const stored = {
    fetchedAt: "2026-12-03T06:00:00.000Z",
    source: "Finnhub" as const,
    earnings: [{ date: "2026-12-10", symbol: "AAPL" }],
    ipos: [],
  };
  async function load(flagOn: boolean) {
    vi.resetModules();
    vi.doMock("@/lib/cache/swr", () => ({
      cacheGet: async () => null,
      cachePut: async () => undefined,
    }));
    vi.doMock("@/lib/db/queries/snapshots", () => ({
      getSnapshot: async () => ({ payload: stored, fetchedAt: stored.fetchedAt }),
      putSnapshot: async () => true,
    }));
    vi.stubEnv("NEXT_PUBLIC_FLAG_TRUST_V3", flagOn ? "1" : "");
    return import("./calendar");
  }
  afterEach(() => {
    vi.doUnmock("@/lib/cache/swr");
    vi.doUnmock("@/lib/db/queries/snapshots");
    vi.unstubAllEnvs();
  });

  it("with trustV3, an instance without KV reads the copy stored in Postgres", async () => {
    const { readCalendars } = await load(true);
    const c = await readCalendars(Date.parse("2026-12-03T12:00:00Z"));
    expect(c?.earnings?.map((e) => e.symbol)).toEqual(["AAPL"]);
    expect(c?.fetchedAt).toBe(stored.fetchedAt);
  });

  it("with the flag off, behaviour is unchanged (KV only)", async () => {
    const { readCalendars } = await load(false);
    expect(await readCalendars(Date.parse("2026-12-03T12:00:00Z"))).toBeNull();
  });
});
