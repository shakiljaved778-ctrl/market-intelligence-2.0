"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/States";
import { relativeTime } from "@/lib/format/relative-time";
import { loadWatchlist, WATCHLIST_API_MAX } from "@/lib/my/watchlist";
import type { WatchlistStory } from "@/lib/my/watchlist-news";

type State =
  | { kind: "loading" }
  | { kind: "none" }
  | { kind: "error" }
  | { kind: "ok"; stories: WatchlistStory[] };

/**
 * v3 Phase 6 B1 (`layoutV3`): "Your watchlist in the news" on My Mizaan —
 * ranked stories naming the reader's symbols, from Mizaan's stored wire.
 */
export function WatchlistNews() {
  const [state, setState] = useState<State>({ kind: "loading" });
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const list = loadWatchlist().slice(0, WATCHLIST_API_MAX);
      if (list.length === 0) {
        if (!cancelled) setState({ kind: "none" });
        return;
      }
      if (!cancelled) setState({ kind: "loading" });
      try {
        const res = await fetch(
          `/api/wire/by-tickers?symbols=${encodeURIComponent(list.join(","))}`,
        );
        if (!res.ok) throw new Error(String(res.status));
        const { stories } = (await res.json()) as { stories: WatchlistStory[] };
        if (!cancelled) setState({ kind: "ok", stories });
      } catch {
        if (!cancelled) setState({ kind: "error" });
      }
    };
    void load();
    window.addEventListener("mizaan:watchlist", load);
    return () => {
      cancelled = true;
      window.removeEventListener("mizaan:watchlist", load);
    };
  }, []);

  return (
    <section aria-labelledby="watch-news-heading" className="mb-10">
      <h2 id="watch-news-heading" className="t-h3 font-editorial text-ink mb-3">
        Your watchlist in the news
      </h2>
      {state.kind === "loading" ? (
        <div aria-busy className="flex flex-col gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      ) : state.kind === "none" ? (
        <EmptyState
          title="No symbols yet"
          hint="Stories about the symbols you watch will appear here."
        />
      ) : state.kind === "error" ? (
        <ErrorState title="Couldn’t load these stories" />
      ) : state.stories.length === 0 ? (
        <EmptyState
          title="No recent stories"
          hint="None of the stories we hold names your symbols right now."
        />
      ) : (
        <ul className="border-hairline bg-surface rounded-[8px] border px-4">
          {state.stories.map((s) => (
            <li key={s.slug} className="border-hairline border-b py-3 last:border-0">
              <Link
                href={`/news/${s.slug}`}
                className="text-ink hover:text-brand font-sans text-[15px] font-bold"
              >
                {s.title}
              </Link>
              <p className="text-ink-3 mt-1 text-[12px]">
                <span className="tnum">{s.matched.join(" · ")}</span>
                {" · "}
                {s.sourceCount === 1 ? "1 source" : `${s.sourceCount} sources`}
                {" · "}
                {relativeTime(s.eventTime)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
