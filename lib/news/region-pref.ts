import { z } from "zod";
import raw from "@/config/region-preference.json";
import { BUCKETS, MIX_CONFIG, type Bucket, type MixConfig } from "@/lib/news/mix";
import {
  REGION_COOKIE,
  REGION_PREF_LABELS,
  REGION_PREFS,
  type RegionPref,
} from "@/lib/news/region-pref-ids";

/**
 * v3 Phase 6 B2 (`homeV3`, brief §11.2): the homepage region switcher. A
 * reader's choice swaps in a different set of regional shares
 * (`config/region-preference.json`) for the SAME additive mix engine, so the
 * backfill chain and the freshness windows still apply: a thin region passes
 * its slots on and nothing stale fills a gap. Stories, ranks and stored
 * regions are never changed. PURE apart from the JSON import.
 */
export { REGION_COOKIE, REGION_PREF_LABELS, REGION_PREFS };
export type { RegionPref };

/** The region rail (content/home-rails.ts) each choice brings to the front. */
export const PREF_BUCKET: Record<RegionPref, Bucket> = {
  global: "global",
  "middle-east": "mena",
  qatar: "qatar",
  uae: "uae",
  saudi: "saudi",
};

const Shares = z
  .record(z.enum(BUCKETS), z.number().min(0).max(100))
  .refine(
    (s) => Math.abs(BUCKETS.reduce((sum, b) => sum + (s[b] ?? 0), 0) - 100) < 1e-9,
    { message: "region-preference shares must sum to 100" },
  );
const Schema = z.object({
  shares: z.object({
    "middle-east": Shares,
    qatar: Shares,
    uae: Shares,
    saudi: Shares,
  }),
});

/** Validated at import: a malformed file fails the build and tests, never a page. */
export const REGION_SHARES = Schema.parse(raw).shares;

export function isRegionPref(v: unknown): v is RegionPref {
  return typeof v === "string" && (REGION_PREFS as readonly string[]).includes(v);
}

/** PURE: the mix config for a choice ("global" is the standard mix, unchanged). */
export function mixFor(pref: RegionPref, base: MixConfig = MIX_CONFIG): MixConfig {
  if (pref === "global") return base;
  return { ...base, shares: { ...REGION_SHARES[pref] } };
}

/** PURE: rails in their usual order, with the chosen region's rail first. */
export function railsFirst<T extends { bucket: Bucket }>(
  rails: readonly T[],
  pref: RegionPref,
): T[] {
  if (pref === "global") return [...rails];
  const want = PREF_BUCKET[pref];
  return [
    ...rails.filter((r) => r.bucket === want),
    ...rails.filter((r) => r.bucket !== want),
  ];
}
