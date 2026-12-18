"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { CONSENT_COOKIE, track } from "@/lib/analytics/events";

/**
 * Page views, read depth on stories and quote views (master prompt §10.7),
 * plus the consent banner. Nothing is recorded until the reader accepts.
 */
export function Analytics() {
  const path = usePathname();
  const [asked, setAsked] = useState(true);

  useEffect(() => {
    setAsked(
      document.cookie.split("; ").some((c) => c.startsWith(`${CONSENT_COOKIE}=`)),
    );
  }, []);

  useEffect(() => {
    track("page_view", { path: path.split("/")[1] || "home" });
    if (path.startsWith("/quote/"))
      track("quote_view", { symbol: path.split("/")[2] ?? "" });
    if (!path.startsWith("/news/") || path.startsWith("/news/section")) return;
    const done = new Set<number>();
    const onScroll = () => {
      const h = document.documentElement;
      const pct = ((h.scrollTop + window.innerHeight) / h.scrollHeight) * 100;
      for (const mark of [50, 90] as const)
        if (pct >= mark && !done.has(mark)) {
          done.add(mark);
          track(mark === 50 ? "article_read_50" : "article_read_90");
        }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [path]);

  const answer = (yes: boolean) => {
    document.cookie = `${CONSENT_COOKIE}=${yes ? "1" : "0"}; path=/; max-age=31536000; samesite=lax`;
    setAsked(true);
    if (yes) track("page_view", { path: path.split("/")[1] || "home" });
  };

  if (asked) return null;
  return (
    <div
      role="region"
      aria-label="Usage counts"
      className="border-hairline bg-surface fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-50 mx-auto max-w-[640px] rounded-[8px] border p-4 shadow-lg lg:bottom-3"
    >
      <p className="text-ink-2 text-[13px]">
        May Mizaan count anonymous page and feature use on its own server? No
        third-party trackers, no personal data, no cookies beyond this choice.
      </p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => answer(true)}
          className="bg-brand text-on-brand rounded-[6px] px-3 py-1.5 text-[13px] font-medium"
        >
          Allow counts
        </button>
        <button
          type="button"
          onClick={() => answer(false)}
          className="border-hairline text-ink-2 rounded-[6px] border px-3 py-1.5 text-[13px]"
        >
          No thanks
        </button>
      </div>
    </div>
  );
}
