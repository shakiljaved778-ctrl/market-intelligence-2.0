"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState, Skeleton } from "@/components/ui/States";
import { relativeTime } from "@/lib/format/relative-time";
import { loadSaved, SAVED_EVENT, saveSaved, type SavedStory } from "@/lib/my/saved";

/** v3 Phase 6 B1 (`layoutV3`): the stories saved in this browser, newest first. */
export function SavedList() {
  const [list, setList] = useState<SavedStory[] | null>(null);
  useEffect(() => {
    const sync = () => setList(loadSaved());
    sync();
    window.addEventListener(SAVED_EVENT, sync);
    return () => window.removeEventListener(SAVED_EVENT, sync);
  }, []);

  return (
    <section aria-labelledby="saved-heading" className="mb-10">
      <h2 id="saved-heading" className="t-h3 font-editorial text-ink mb-3">
        Saved stories
      </h2>
      {list === null ? (
        <Skeleton className="h-10 w-full" />
      ) : list.length === 0 ? (
        <EmptyState
          title="Nothing saved yet"
          hint="Use “Save” on any story to keep it here."
        />
      ) : (
        <ul className="border-hairline bg-surface rounded-[8px] border px-4">
          {list.map((s) => (
            <li
              key={s.slug}
              className="border-hairline flex items-start justify-between gap-3 border-b py-3 last:border-0"
            >
              <span className="min-w-0">
                <Link
                  href={`/news/${s.slug}`}
                  className="text-ink hover:text-brand font-sans text-[15px] font-bold"
                >
                  {s.title}
                </Link>
                <span className="text-ink-3 block text-[12px]">
                  Saved {relativeTime(s.savedAt)}
                </span>
              </span>
              <button
                type="button"
                onClick={() => saveSaved(list.filter((x) => x.slug !== s.slug))}
                className="btn btn-ghost min-h-[36px] shrink-0 text-[12px]"
                aria-label={`Remove “${s.title}” from saved stories`}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
