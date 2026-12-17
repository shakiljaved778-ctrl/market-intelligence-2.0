/**
 * Top stories exclusions (owner decision, 2026-12-17): routine regulator
 * notices never fill the homepage Top stories block (the lead included).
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
];

/** PURE: true when a story comes only from the excluded notice feeds. */
export function isNoticeOnly(
  c: { sourceIds?: readonly string[] | null },
  excluded: readonly string[] = TOP_STORIES_EXCLUDED_SOURCES,
): boolean {
  const ids = c.sourceIds ?? [];
  return ids.length > 0 && ids.every((id) => excluded.includes(id));
}
