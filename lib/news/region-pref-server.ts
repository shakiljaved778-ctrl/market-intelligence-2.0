import { cookies } from "next/headers";
import { flag } from "@/lib/flags";
import { isRegionPref, REGION_COOKIE, type RegionPref } from "./region-pref";

/**
 * v3 Phase 6 B2 (`homeV3`): the reader's homepage region, from a cookie so the
 * Server Component renders the right mix with no client flash. "global" (the
 * standard mix) whenever the flag is off or nothing is chosen.
 */
export async function getRegionPref(): Promise<RegionPref> {
  if (!flag("homeV3")) return "global";
  const value = (await cookies()).get(REGION_COOKIE)?.value;
  return isRegionPref(value) ? value : "global";
}
