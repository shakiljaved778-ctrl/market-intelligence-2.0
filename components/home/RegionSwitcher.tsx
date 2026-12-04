"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import {
  REGION_COOKIE,
  REGION_PREF_LABELS,
  REGION_PREFS,
  type RegionPref,
} from "@/lib/news/region-pref-ids";

/**
 * v3 Phase 6 B2 (`homeV3`): Global / Middle East / Qatar / UAE / Saudi. The
 * choice is a cookie, so the server re-renders the homepage with that
 * region's mix; like the currency toggle, no client-side flash.
 */
export function RegionSwitcher({ current }: { current: RegionPref }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function select(next: RegionPref) {
    if (next === current) return;
    document.cookie = `${REGION_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    startTransition(() => router.refresh());
  }

  return (
    <div
      role="group"
      aria-label="Homepage region"
      className="border-line bg-surface inline-flex max-w-full items-center overflow-x-auto rounded-[6px] border p-0.5"
    >
      {REGION_PREFS.map((r) => {
        const active = r === current;
        return (
          <button
            key={r}
            type="button"
            onClick={() => select(r)}
            aria-pressed={active}
            disabled={pending}
            className={`rounded-[4px] px-2.5 py-1 text-[12px] whitespace-nowrap transition-colors ${
              active ? "bg-raised text-text-hi" : "text-text-mid hover:text-text-hi"
            }`}
          >
            {REGION_PREF_LABELS[r]}
          </button>
        );
      })}
    </div>
  );
}
