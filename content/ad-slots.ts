/**
 * Ad slot registry (master prompt §10.5). Each slot reserves its size so an
 * ad can never shift the page. No ad network is connected: with
 * NEXT_PUBLIC_ADS_MODE="placeholder" (staging) a slot shows a labelled empty
 * box; otherwise it renders nothing. Slots are never placed inside Breaking,
 * data tables or the market strip.
 */
export interface AdSlotDef {
  id: string;
  /** Width × height in CSS px (desktop); mobile uses the same height. */
  width: number;
  height: number;
  page: "all" | "home" | "article" | "quote";
  position: string;
}

export const AD_SLOTS: readonly AdSlotDef[] = [
  {
    id: "header-leaderboard",
    width: 728,
    height: 90,
    page: "all",
    position: "Below the header and market strip",
  },
  {
    id: "feed-native-3",
    width: 0,
    height: 120,
    page: "home",
    position: "In the story feed, after the third card",
  },
  {
    id: "article-mid",
    width: 300,
    height: 250,
    page: "article",
    position: "After the article body",
  },
  {
    id: "quote-rail",
    width: 300,
    height: 250,
    page: "quote",
    position: "Quote page right rail",
  },
];

export function adSlot(id: string): AdSlotDef | null {
  return AD_SLOTS.find((s) => s.id === id) ?? null;
}
