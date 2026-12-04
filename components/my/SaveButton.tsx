"use client";

import { useEffect, useState } from "react";
import { loadSaved, SAVED_EVENT, saveSaved, toggledSaved } from "@/lib/my/saved";

/** v3 Phase 6 B1 (`layoutV3`): save or unsave a story in this browser. */
export function SaveButton({ slug, title }: { slug: string; title: string }) {
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    const sync = () => setSaved(loadSaved().some((s) => s.slug === slug));
    sync();
    window.addEventListener(SAVED_EVENT, sync);
    return () => window.removeEventListener(SAVED_EVENT, sync);
  }, [slug]);
  return (
    <button
      type="button"
      aria-pressed={saved}
      onClick={() => saveSaved(toggledSaved(loadSaved(), { slug, title }))}
      className="btn btn-ghost text-[12px]"
    >
      <span aria-hidden>{saved ? "■" : "□"}</span> {saved ? "Saved" : "Save"}
    </button>
  );
}
