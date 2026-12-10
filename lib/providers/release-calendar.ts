import { EDGAR_USER_AGENT } from "@/lib/curation/edgar";
import { feedTimeout } from "@/lib/curation/feed-timeout";
import { isAllowed } from "@/lib/curation/robots";

/**
 * Official economic-release schedules (Mizaan 2.0 §8.5): the agencies' own
 * published calendars, free and without keys. The ONLY place these URLs are
 * fetched; scheduled jobs only, results stored in KV (never on page render).
 * robots.txt is checked before every fetch.
 */
export const RELEASE_SOURCES = {
  bls: "https://www.bls.gov/schedule/news_release/bls.ics",
  fomc: "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm",
  ecb: "https://www.ecb.europa.eu/press/calendars/mgcgc/html/index.en.html",
  bea: "https://www.bea.gov/news/schedule",
} as const;

/** Fetch one official page as text (robots-checked); null on any failure. */
export async function fetchOfficialText(
  url: string,
): Promise<{ status: number; type: string; text: string } | null> {
  try {
    if (!(await isAllowed(url)))
      return { status: 0, type: "robots-disallowed", text: "" };
    const res = await fetch(url, {
      headers: {
        "user-agent": EDGAR_USER_AGENT,
        accept: "text/calendar,text/html,*/*",
      },
      cache: "no-store",
      ...feedTimeout(),
    });
    return {
      status: res.status,
      type: res.headers.get("content-type") ?? "",
      text: res.ok ? await res.text() : "",
    };
  } catch (err) {
    console.warn(`[releases] ${url} failed:`, err);
    return null;
  }
}
