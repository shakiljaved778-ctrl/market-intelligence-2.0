"use client";

import { useEffect } from "react";

/**
 * Mizaan 2.0 §10.5: keep the no-ads hint cookie in step with the plan shown
 * on /account (e.g. right after an upgrade), so ad slots on cached pages are
 * hidden for paid plans. The hint only hides ads; it grants nothing.
 */
export function PlanHint({ noAds }: { noAds: boolean }) {
  useEffect(() => {
    try {
      document.cookie = noAds
        ? `mi_noads=1; Path=/; SameSite=Lax; Max-Age=${30 * 24 * 3600}`
        : "mi_noads=; Path=/; SameSite=Lax; Max-Age=0";
    } catch {
      // Cookies blocked: ads simply stay visible.
    }
  }, [noAds]);
  return null;
}
