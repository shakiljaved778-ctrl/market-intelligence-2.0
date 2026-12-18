import { createHash } from "node:crypto";

/**
 * Front page v2, Feature B: the facts a Mizaan Brief may use — the reports'
 * headlines and summaries (what Mizaan stores; never article bodies) and the
 * stored market data for the story's instruments. PURE.
 */
export interface BriefSource {
  name: string;
  url: string;
  headline: string;
  dek: string | null;
  publishedAt: string;
}

export interface BriefMarket {
  symbol: string;
  priceUsd: number;
  changePct: number;
  provider: string;
  asOf: string;
}

export interface BriefFacts {
  slug: string;
  title: string;
  eventTime: string;
  region: "intl" | "me";
  sources: BriefSource[];
  markets: BriefMarket[];
}

const pct = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(2)}%`;

/** The facts as the model sees them, one per line. */
export function factsLines(f: BriefFacts): string[] {
  return [
    `Story: ${f.title}`,
    `First reported: ${f.eventTime.slice(0, 16).replace("T", " ")} UTC`,
    ...f.sources.map(
      (s) =>
        `Reported by ${s.name} (${s.publishedAt.slice(0, 10)}): ${s.headline}${s.dek ? ` — ${s.dek}` : ""}`,
    ),
    ...f.markets.map(
      (m) =>
        `Market data: ${m.symbol} US$${m.priceUsd.toFixed(2)}, ${pct(m.changePct)} (${m.provider}, ${m.asOf.slice(0, 16).replace("T", " ")} UTC)`,
    ),
  ];
}

/** Changes when the facts change (a new report, a new price), so the brief is redone. */
export function factsHash(f: BriefFacts): string {
  return createHash("sha256")
    .update(
      JSON.stringify([
        f.title,
        f.sources.map((s) => [s.url, s.headline, s.dek]),
        f.markets.map((m) => [m.symbol, m.changePct.toFixed(1)]),
      ]),
    )
    .digest("hex")
    .slice(0, 16);
}
