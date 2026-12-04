import Link from "next/link";

/** The day the current story-summary checks (rules "v4") came into force. */
export const SUMMARY_RULES_SINCE = "2026-11-14";

/**
 * v3 Phase 7A (`seoV3`, brief §12.3): "How this was made" under an AI-written
 * story summary. States only what the pipeline actually records and does
 * (lib/providers/groq.ts generateBrief; /ai-methodology): the model stored
 * with the summary, the cited reports, the automatic checks every published
 * summary passed, and that no editor reviews it first. The rules version is
 * not stored per story, so it is given by date. Native <details>, no script.
 */
export function HowMade({
  model,
  sources,
  eventTime,
}: {
  /** Model id stored with the summary (clusters.brief_model). */
  model: string;
  /** Number of cited reports listed under "Sources". */
  sources: number;
  /** The story's event time, to say which rules were in force. */
  eventTime: string;
}) {
  const current = eventTime.slice(0, 10) >= SUMMARY_RULES_SINCE;
  return (
    <details className="border-hairline group mt-4 border-t pt-3">
      <summary className="text-ink-2 hover:text-ink flex cursor-pointer list-none items-center gap-1.5 text-[12px] font-medium [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="transition-transform group-open:rotate-90">
          ›
        </span>
        How this was made
      </summary>
      <dl className="text-ink-2 mt-3 grid grid-cols-1 gap-x-4 gap-y-2 text-[12px] sm:grid-cols-[9rem_1fr]">
        <dt className="text-ink-3">Written by</dt>
        <dd>
          <span className="tnum">{model}</span>, an open-weight model run on Groq, in a
          scheduled job. It is stored, not generated when you load the page.
        </dd>
        <dt className="text-ink-3">Sources</dt>
        <dd>
          {sources} cited {sources === 1 ? "report" : "reports"}, listed and linked
          under{" "}
          <a href="#sources" className="text-brand hover:underline">
            Sources
          </a>
          . The model is given only those reports&rsquo; headlines and summaries, plus
          the stored price moves of companies the story names.
        </dd>
        <dt className="text-ink-3">Checks passed</dt>
        <dd>
          Every figure and every named institution appears in that material, and nothing
          covers a topic Mizaan excludes. A summary that fails these checks after one
          rewrite is not published.
          {current
            ? null
            : " This story predates the current checks (in force since 14 Nov 2026)."}
        </dd>
        <dt className="text-ink-3">Human review</dt>
        <dd>
          Not reviewed by an editor before publication.{" "}
          <Link href="/corrections" className="text-brand hover:underline">
            Report an error
          </Link>
          .
        </dd>
      </dl>
      <p className="text-ink-3 mt-3 text-[11px]">
        More in{" "}
        <Link href="/ai-methodology" className="hover:underline">
          AI methodology
        </Link>
        .
      </p>
    </details>
  );
}
