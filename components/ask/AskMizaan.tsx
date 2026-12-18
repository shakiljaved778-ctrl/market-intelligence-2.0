"use client";

import Link from "next/link";
import { useState } from "react";

interface AskStory {
  slug: string;
  title: string;
  eventTime: string;
  sourceCount: number;
}
type AskResult =
  | { kind: "stories"; message: string; stories: AskStory[]; remaining: number }
  | { kind: "refused" | "limit" | "error"; message: string };

/**
 * Ask Mizaan (Mizaan 2.0 §8.4), UI only: the answer is the Mizaan stories
 * that cover the question, each linked; no AI-written text. Advice is refused.
 */
export function AskMizaan({ ticker, slug }: { ticker?: string; slug?: string }) {
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<AskResult | null>(null);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    if (q.trim().length < 3) return;
    setBusy(true);
    try {
      const r = await fetch("/api/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ q, ticker, slug }),
      });
      setRes((await r.json()) as AskResult);
    } catch {
      setRes({ kind: "error", message: "The question could not be sent. Try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="ask-heading" className="card p-5">
      <h2 id="ask-heading" className="text-text-hi text-[15px] font-semibold">
        Ask Mizaan
      </h2>
      <p className="text-text-low mt-1 text-[12px]">
        Answers come from Mizaan&rsquo;s own stories, each linked. No personal
        investment advice.
      </p>
      <form onSubmit={ask} className="mt-3 flex gap-2">
        <label htmlFor="ask-input" className="sr-only">
          Your question
        </label>
        <input
          id="ask-input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          maxLength={300}
          placeholder={
            ticker
              ? `Why did ${ticker} move?`
              : "What happened, and why does it matter?"
          }
          className="border-line bg-surface text-text-hi min-w-0 flex-1 rounded-[6px] border px-3 py-2 text-[13px]"
        />
        <button
          type="submit"
          disabled={busy}
          className="bg-brand text-on-brand rounded-[6px] px-3 py-2 text-[13px] font-medium"
        >
          {busy ? "Asking…" : "Ask"}
        </button>
      </form>
      <div aria-live="polite" className="mt-3 text-[13px]">
        {res ? (
          <>
            <p className="text-text-mid">{res.message}</p>
            {res.kind === "stories" && res.stories.length > 0 ? (
              <ul className="mt-2 space-y-1.5">
                {res.stories.map((s) => (
                  <li key={s.slug}>
                    <Link
                      href={`/news/${s.slug}`}
                      className="text-text-hi hover:text-iris underline underline-offset-2"
                    >
                      {s.title}
                    </Link>{" "}
                    <span className="text-text-low">
                      · {s.sourceCount} {s.sourceCount === 1 ? "source" : "sources"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        ) : null}
      </div>
    </section>
  );
}
