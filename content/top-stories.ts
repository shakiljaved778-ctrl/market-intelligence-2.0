/**
 * Top stories exclusions (owner decisions, 2026-12-17): routine regulator
 * notices and central-bank speeches never fill the homepage Top stories block
 * (the lead included).
 * A story is left out when EVERY source behind it is one of these feeds, so
 * an RBI or SEC item that another outlet also reports still counts. The
 * stories stay on the wire, in their sections and on their own pages.
 *
 * SEC EDGAR filings (registrations, 8-K, 424B4 prospectuses) are company
 * filings, not SEC notices, and are not listed here.
 */
export const TOP_STORIES_EXCLUDED_SOURCES: readonly string[] = [
  "rbi-press", // Reserve Bank of India press releases and notices
  "sec-press", // SEC press releases
  "sec-statements", // SEC statements and speeches
  // FTC press releases (default chosen 2026-12-18 when the feed was added):
  // mostly routine consumer-protection and enforcement notices, like SEC
  // press releases. A merger challenge another source also reports counts.
  "ftc-press",
  // Central-bank speech feeds (owner decision, 2026-12-17): speeches only.
  "fed-speeches", // U.S. Federal Reserve speeches
  "boe-speeches", // Bank of England speeches
];

/**
 * Central-bank feeds that carry speeches and interviews alongside real news
 * (rate decisions, policy statements). From these, only an item whose
 * headline marks it as a speech, interview, transcript, remarks or testimony
 * is kept out of Top stories (owner decision, 2026-12-17); decisions stay.
 */
export const CENTRAL_BANK_SOURCES: readonly string[] = [
  "fed-press",
  "fed-speeches",
  "ecb-press",
  "ecb-publications",
  "boe-news",
  "boe-speeches",
  "bis-press",
  "boc-press",
  "snb-press",
  "rbnz-news",
  "rbi-press",
];

const SPEECH =
  /\b(speech(es)?|speaks|remarks|transcript|interview|testimony|testifies|fireside|keynote|lecture|podcast|panel discussion|in conversation|introductory statement|opening statement|address(es)? (to|at|by|before))\b/i;

/** PURE: true when a story comes only from the excluded notice feeds. */
export function isNoticeOnly(
  c: { sourceIds?: readonly string[] | null },
  excluded: readonly string[] = TOP_STORIES_EXCLUDED_SOURCES,
): boolean {
  const ids = c.sourceIds ?? [];
  return ids.length > 0 && ids.every((id) => excluded.includes(id));
}

/**
 * PURE: a central-bank speech, interview or transcript — every source is a
 * central-bank feed and the headline says what it is ("Transcript of the
 * Governor's pooled broadcast interview", "Bowman, Introductory Remarks").
 */
export function isCentralBankSpeech(
  c: {
    sourceIds?: readonly string[] | null;
    title: string;
    sourceTitle?: string | null;
  },
  banks: readonly string[] = CENTRAL_BANK_SOURCES,
): boolean {
  const ids = c.sourceIds ?? [];
  if (ids.length === 0 || !ids.every((id) => banks.includes(id))) return false;
  return SPEECH.test(c.sourceTitle ?? c.title);
}

/** PURE: kept out of the homepage Top stories block (lead included). */
export function keptOutOfTopStories(c: {
  sourceIds?: readonly string[] | null;
  title: string;
  sourceTitle?: string | null;
}): boolean {
  return isNoticeOnly(c) || isCentralBankSpeech(c);
}
