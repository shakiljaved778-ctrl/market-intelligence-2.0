import { describe, expect, it } from "vitest";
import { calendarEvents, toIcs } from "./calendar";
import { epsVerdict, recentResults } from "@/lib/market/calendar";
import type { StoredCalendar } from "@/lib/market/calendar";

const cal: StoredCalendar = {
  fetchedAt: "2026-12-03T06:00:00.000Z",
  source: "Finnhub",
  earnings: [
    {
      date: "2026-12-10",
      symbol: "AAPL",
      hour: "amc",
      quarter: 1,
      year: 2027,
      epsEstimate: 2.1,
    },
    { date: "2026-12-01", symbol: "MSFT" },
  ],
  ipos: [
    {
      date: "2026-12-05",
      name: "Acme, Inc.",
      symbol: "ACME",
      exchange: "NASDAQ",
      price: "15.00-17.00",
    },
  ],
};

describe("calendarEvents", () => {
  it("lists upcoming earnings and IPOs by date, never past ones", () => {
    const ev = calendarEvents(cal, "2026-12-03");
    expect(ev.map((e) => e.date)).toEqual(["2026-12-05", "2026-12-10"]);
    expect(ev[1]!.detail).toContain("consensus EPS 2.10 (Finnhub)");
    expect(ev[1]!.detail).toContain("after the close");
  });
});

describe("toIcs", () => {
  it("writes valid all-day events with escaped text and CRLF lines", () => {
    const ics = toIcs(
      calendarEvents(cal, "2026-12-03"),
      new Date("2026-12-03T12:00:00Z"),
      "https://www.mizaan.tech",
    );
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("DTSTART;VALUE=DATE:20261205");
    expect(ics).toContain("DTEND;VALUE=DATE:20261206");
    expect(ics).toContain("DTSTAMP:20261203T120000Z");
    expect(ics).toContain("SUMMARY:IPO · Acme\\, Inc. (ACME)");
    for (const line of ics.split("\r\n")) expect(line.length).toBeLessThanOrEqual(75);
  });
});

describe("earnings results (v3 Phase 2)", () => {
  it("beat / miss / in line compares reported EPS with the estimate only", () => {
    expect(epsVerdict({ epsActual: 1.2, epsEstimate: 1.1 })).toBe("beat");
    expect(epsVerdict({ epsActual: 1.0, epsEstimate: 1.1 })).toBe("miss");
    expect(epsVerdict({ epsActual: 1.102, epsEstimate: 1.1 })).toBe("in line");
    expect(epsVerdict({ epsActual: 1.2, epsEstimate: null })).toBeNull();
  });

  it("keeps last week's reported results for covered names only", () => {
    const now = Date.parse("2026-12-03T12:00:00Z");
    const rows = recentResults(
      [
        { date: "2026-12-01", symbol: "AAPL", epsActual: 2, epsEstimate: 1.9 },
        { date: "2026-12-02", symbol: "ZZZZ", epsActual: 1, epsEstimate: 1 },
        { date: "2026-11-20", symbol: "MSFT", epsActual: 3, epsEstimate: 3 },
        { date: "2026-12-02", symbol: "MSFT", epsActual: null, epsEstimate: 3 },
      ],
      new Set(["AAPL", "MSFT"]),
      now,
    );
    expect(rows.map((r) => r.symbol)).toEqual(["AAPL"]);
  });
});
