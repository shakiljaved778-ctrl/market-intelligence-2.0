/**
 * v3 Phase 6 B2 (`homeV3`): the region switcher's ids, labels and cookie name.
 * No imports, so the client switcher can use them without pulling the mix
 * engine (and its server-only dependencies) into the browser bundle.
 */
export const REGION_PREFS = ["global", "middle-east", "qatar", "uae", "saudi"] as const;
export type RegionPref = (typeof REGION_PREFS)[number];
export const REGION_COOKIE = "mi_region" as const;

export const REGION_PREF_LABELS: Record<RegionPref, string> = {
  global: "Global",
  "middle-east": "Middle East",
  qatar: "Qatar",
  uae: "UAE",
  saudi: "Saudi",
};
