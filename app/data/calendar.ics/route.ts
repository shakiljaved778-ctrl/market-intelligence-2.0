import { calendarEvents, toIcs } from "@/lib/data/calendar";
import { flag } from "@/lib/flags";
import { readCalendars } from "@/lib/market/calendar";
import { SITE_URL } from "@/lib/site";

/** v3 Phase 2 (`dataV3`): the stored earnings and IPO calendar as an iCalendar file. */
export async function GET(): Promise<Response> {
  if (!flag("dataV3")) return new Response("Not found", { status: 404 });
  const now = new Date();
  const cal = await readCalendars(now.getTime()).catch(() => null);
  const body = toIcs(
    calendarEvents(cal, now.toISOString().slice(0, 10)),
    now,
    SITE_URL,
  );
  return new Response(body, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": 'attachment; filename="mizaan-calendar.ics"',
      "cache-control": "public, max-age=900",
    },
  });
}
