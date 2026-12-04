"use client";

import { useState } from "react";
import { DENSITY_COOKIE } from "@/lib/theme/theme";

/**
 * v3 Phase 6 B2 (`homeV3`, brief §11.1): Comfortable (default) / Compact
 * ("terminal") density. Compact scales the rem-based type and spacing down
 * one step (CSS: `:root[data-density="compact"]`), so more fits on a screen;
 * no new colour or font. Applied at once and remembered in a cookie, so the
 * server renders it with no flash on the next page.
 */
export function DensityToggle({ compact }: { compact: boolean }) {
  const [active, setActive] = useState(compact);

  function toggle() {
    const next = !active;
    setActive(next);
    const root = document.documentElement;
    if (next) root.setAttribute("data-density", "compact");
    else root.removeAttribute("data-density");
    document.cookie = `${DENSITY_COOKIE}=${next ? "compact" : "comfortable"}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={active}
      onClick={toggle}
      className={`border-hairline bg-surface inline-flex min-h-[44px] items-center gap-2 rounded-[6px] border px-3 text-[12px] transition-colors md:min-h-8 md:px-2 ${
        active ? "text-brand" : "text-ink-3 hover:text-ink"
      }`}
    >
      <span aria-hidden className="tnum text-[11px] leading-none">
        {active ? "≡" : "☰"}
      </span>
      <span className="whitespace-nowrap">Compact view</span>
      <span className="text-ink-3">{active ? "on" : "off"}</span>
    </button>
  );
}
