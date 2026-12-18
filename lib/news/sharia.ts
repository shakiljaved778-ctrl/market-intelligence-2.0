/**
 * Front page enhancement 8.2 (m3Sharia): a deterministic `islamic_finance`
 * tag for the Sharia-compliant finance block — sukuk, Islamic banks, takaful,
 * Sharia-compliant funds, AAOIFI and IFSB standards, Islamic fintech. Read
 * time only (the stored topics and the clustering are untouched). The Qatar
 * Central Bank exclusion is applied before this, at read time, as everywhere.
 * PURE.
 */
import type { WireCluster } from "@/lib/news/read";

const ISLAMIC_FINANCE =
  /\b(sukuk|islamic (finance|banks?|banking|bonds?|fintech|windows?|capital markets?|funds?)|shari'?a\w*|shari'?ah[- ]compliant|takaful|retakaful|aaoifi|ifsb|murabaha|ijara|mudaraba|musharaka|wakala|halal (investing|investment|finance))\b/i;

export function isIslamicFinance(
  c: Pick<WireCluster, "title" | "sourceTitle" | "dek">,
): boolean {
  return ISLAMIC_FINANCE.test(`${c.sourceTitle ?? c.title} ${c.dek ?? ""}`);
}

/** The newest Islamic finance stories from the last `days`, at most `n`. */
export function islamicFinanceStories(
  wire: readonly WireCluster[],
  now: number,
  opts: { n?: number; days?: number; exclude?: ReadonlySet<string> } = {},
): WireCluster[] {
  const since = now - (opts.days ?? 7) * 86_400_000;
  return wire
    .filter(
      (c) =>
        isIslamicFinance(c) &&
        Date.parse(c.eventTime) >= since &&
        !(opts.exclude?.has(c.slug) ?? false),
    )
    .sort((a, b) => Date.parse(b.eventTime) - Date.parse(a.eventTime))
    .slice(0, opts.n ?? 5);
}
