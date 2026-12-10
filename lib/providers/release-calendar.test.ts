import { describe, expect, it } from "vitest";
import {
  parseBea,
  parseBlsIcs,
  parseEcb,
  parseFomc,
  zonedToUtc,
} from "./release-calendar";

describe("official release calendars (m2 §8.5), from the real formats", () => {
  it("converts New York and Frankfurt wall-clock times across daylight saving", () => {
    expect(zonedToUtc(2026, 1, 10, 8, 30, "America/New_York").toISOString()).toBe(
      "2026-01-10T13:30:00.000Z",
    );
    expect(zonedToUtc(2026, 7, 10, 8, 30, "America/New_York").toISOString()).toBe(
      "2026-07-10T12:30:00.000Z",
    );
    expect(zonedToUtc(2026, 12, 17, 14, 15, "Europe/Berlin").toISOString()).toBe(
      "2026-12-17T13:15:00.000Z",
    );
  });

  it("BLS iCalendar", () => {
    const ics = [
      "BEGIN:VCALENDAR",
      "BEGIN:VEVENT",
      "SEQUENCE:1",
      "DTSTART;TZID=US-Eastern:20250110T083000",
      "DURATION:PT0M",
      "SUMMARY:Employment Situation",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "DTSTART;TZID=US-Eastern:20251210T083000",
      "SUMMARY:Consumer Price Index\\, November",
      "END:VEVENT",
    ].join("\r\n");
    const r = parseBlsIcs(ics);
    expect(r.map((x) => [x.at, x.title])).toEqual([
      ["2025-01-10T13:30:00.000Z", "Employment Situation"],
      ["2025-12-10T13:30:00.000Z", "Consumer Price Index, November"],
    ]);
  });

  it("FOMC page: last day of each meeting at 2 pm New York; * marks projections", () => {
    const html = `2026 FOMC Meetings</a></h4></div> <div class="row fomc-meeting" "> <div class="fomc-meeting__month col-xs-5"><strong>January</strong></div> <div class="fomc-meeting__date col-xs-4">27-28</div> </div> <div class="fomc-meeting--shaded row fomc-meeting" "> <div class="fomc-meeting__month col"><strong>Apr/May</strong></div> <div class="fomc-meeting__date col">30-1*</div></div>`;
    expect(parseFomc(html).map((r) => [r.at, r.title])).toEqual([
      ["2026-01-28T19:00:00.000Z", "FOMC rate decision"],
      ["2026-05-01T18:00:00.000Z", "FOMC rate decision and economic projections"],
    ]);
  });

  it("ECB calendar: monetary-policy decision days only", () => {
    const html = `<dl> <dt> 16/12/2026 </dt> <dd> Governing Council of the ECB: monetary policy meeting in Frankfurt (Day 1)<br> </dd> <dt> 17/12/2026 </dt> <dd> Governing Council of the ECB: monetary policy meeting in Frankfurt (Day 2), followed by press conference<br> </dd> <dt> 24/02/2027 </dt> <dd> Governing Council of the ECB: non-monetary policy meeting (virtual)<br> </dd> </dl>`;
    expect(parseEcb(html).map((r) => r.at)).toEqual(["2026-12-17T13:15:00.000Z"]);
  });

  it("BEA schedule table", () => {
    const html = `<tr><td class="scheduled-date no-wrap"><div class="release-date">December 23</div> <small class="text-muted">8:30 AM</small> </td> <td class="views-field"><div class="icon-letter">N</div></td> <td class="release-title views-field" headers="x">GDP (Third Estimate), 3rd Quarter 2026 </td> </tr>`;
    const r = parseBea(html, new Date("2026-12-10T00:00:00Z"));
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({
      at: "2026-12-23T13:30:00.000Z",
      title: "GDP (Third Estimate), 3rd Quarter 2026",
      agency: "BEA",
    });
  });
});
