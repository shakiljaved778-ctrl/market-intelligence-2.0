import type { RankedStory } from "@/lib/ranking/rankStories";
import type { MizaanBrief } from "./mizaan-brief";

/**
 * Front page v2: "5 Things to Know Today" — five one-line bullets, three
 * International then two GCC, refreshed at 07:00 and 16:30 Doha time (the US
 * open). Deterministic (no model): each line is the story's headline, with
 * its first key number from a published brief when there is one. PURE.
 */
export interface FiveThing {
  slug: string;
  pool: "intl" | "me";
  line: string;
  /** A key number chip from the story's brief, when it has an AI brief. */
  chip: { label: string; value: string } | null;
}

export interface FiveThings {
  /** The edition boundary (07:00 or 16:30 Doha) this list was built for. */
  editionAt: string;
  label: "Morning" | "US open";
  items: FiveThing[];
}

const DOHA_OFFSET_MIN = 180;

/** The latest edition boundary at or before `now`: 07:00 or 16:30 Doha (04:00 / 13:30 UTC). */
export function editionBoundary(now: number): {
  at: number;
  label: "Morning" | "US open";
} {
  const d = new Date(now + DOHA_OFFSET_MIN * 60_000);
  const day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const morning = day + 7 * 3_600_000 - DOHA_OFFSET_MIN * 60_000;
  const usOpen = day + 16.5 * 3_600_000 - DOHA_OFFSET_MIN * 60_000;
  if (now >= usOpen) return { at: usOpen, label: "US open" };
  if (now >= morning) return { at: morning, label: "Morning" };
  return { at: usOpen - 86_400_000, label: "US open" };
}

export function buildFiveThings(
  ranked: readonly RankedStory[],
  briefs: ReadonlyMap<string, MizaanBrief>,
  now: number,
): FiveThings {
  const pick = (pool: "intl" | "me", n: number) =>
    ranked
      .filter((s) => s.pool === pool && s.eventWeight > 0)
      .slice(0, n)
      .map((s): FiveThing => {
        const b = briefs.get(s.cluster.slug);
        const chip = b?.kind === "ai" ? (b.keyNumbers[0] ?? null) : null;
        return { slug: s.cluster.slug, pool, line: s.cluster.title, chip };
      });
  let intl = pick("intl", 3);
  let me = pick("me", 2);
  // A short pool borrows from the other one, keeping the International-first order.
  if (me.length < 2) intl = pick("intl", 5 - me.length);
  if (intl.length < 3) me = pick("me", 5 - intl.length);
  const edition = editionBoundary(now);
  return {
    editionAt: new Date(edition.at).toISOString(),
    label: edition.label,
    items: [...intl, ...me].slice(0, 5),
  };
}
