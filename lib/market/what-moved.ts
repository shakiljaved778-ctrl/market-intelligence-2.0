/**
 * Mizaan 2.0 (§8.1) "What moved it" — COMPUTED, no model: the stored move in
 * one sentence with its numbers, plus the coverage that named this company
 * around the move. Numbers come only from the stored quote; a story is listed
 * only when its confirmed tickers include the symbol. PURE.
 */
export interface MovedStory {
  slug: string;
  title: string;
  eventTime: string;
  sourceCount: number;
  tickers: string[];
}

export interface WhatMoved {
  sentence: string;
  stories: MovedStory[];
}

export const WINDOW_HOURS = 48;

export function whatMoved(
  input: {
    symbol: string;
    name: string;
    changePct: number | null;
    priceText: string;
    asOf: string | null;
  },
  coverage: readonly MovedStory[],
  now: number,
): WhatMoved | null {
  const pct = input.changePct;
  if (pct === null || !Number.isFinite(pct) || !input.asOf) return null;
  const at = Date.parse(input.asOf);
  if (!Number.isFinite(at)) return null;
  const r = Math.abs(pct).toFixed(2);
  const verb =
    pct >= 0.005 ? `rose ${r}%` : pct <= -0.005 ? `fell ${r}%` : "was unchanged";
  const sentence = `${input.name} (${input.symbol}) ${verb} to ${input.priceText} in its latest stored session.`;
  const from = at - WINDOW_HOURS * 3_600_000;
  const stories = coverage
    .filter((c) => {
      const t = Date.parse(c.eventTime);
      return (
        c.tickers.map((x) => x.toUpperCase()).includes(input.symbol.toUpperCase()) &&
        Number.isFinite(t) &&
        t >= from &&
        t <= Math.max(at, now)
      );
    })
    .sort(
      (a, b) =>
        b.sourceCount - a.sourceCount ||
        Date.parse(b.eventTime) - Date.parse(a.eventTime),
    )
    .slice(0, 3);
  return { sentence, stories };
}
