import Link from "next/link";
import type { Conflict } from "@/lib/analysis/verify";
import type { ConfidenceLevel, KeyNumber } from "@/lib/analysis/story-panel";

/**
 * v3 Phase 4 (part A, `analysisV3`): the computed half of the story analysis
 * — confidence, key numbers, where sources disagree, what's next and how the
 * page was made. Nothing here is written by a model.
 */
export interface NextItem {
  date: string;
  text: string;
  href: string | null;
}

export function AnalysisPanel({
  level,
  reason,
  numbers,
  conflicts,
  next,
  made,
}: {
  level: ConfidenceLevel;
  reason: string;
  numbers: KeyNumber[];
  conflicts: Conflict[];
  next: NextItem[];
  made: string[];
}) {
  return (
    <section
      aria-labelledby="analysis-panel-heading"
      className="border-hairline bg-surface mb-8 rounded-[8px] border p-5 text-[13px]"
    >
      <h2 id="analysis-panel-heading" className="t-micro text-ink-3">
        The numbers behind this story · computed, not AI-written
      </h2>

      <p className="text-ink mt-3">
        <span className="font-semibold">Confidence: {level}</span>
        <span className="text-ink-3"> — {reason}.</span>
      </p>

      {numbers.length > 0 ? (
        <div className="mt-4">
          <h3 className="text-ink-2 mb-1 font-medium">Key numbers</h3>
          <ul className="space-y-1.5">
            {numbers.map((n) => (
              <li key={`${n.text}-${n.url}`}>
                <span className="tnum text-ink font-semibold">{n.text}</span>
                <span className="text-ink-3"> · {n.context} · </span>
                <a
                  href={n.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand"
                >
                  {n.source} <span aria-hidden>↗</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {conflicts.length > 0 ? (
        <div className="mt-4">
          <h3 className="text-ink-2 mb-1 font-medium">Where sources disagree</h3>
          <ul className="space-y-1">
            {conflicts.map((c, i) => (
              <li key={i} className="text-ink-2">
                {c.values.map((v) => `${v.source}: ${v.text}`).join(" · ")}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {next.length > 0 ? (
        <div className="mt-4">
          <h3 className="text-ink-2 mb-1 font-medium">What&rsquo;s next</h3>
          <ul className="space-y-1">
            {next.map((n) => (
              <li key={`${n.date}-${n.text}`}>
                <span className="tnum text-ink-3">{n.date}</span> ·{" "}
                {n.href ? (
                  <Link href={n.href} className="text-ink hover:text-brand">
                    {n.text}
                  </Link>
                ) : (
                  <span className="text-ink">{n.text}</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-4">
        <h3 className="text-ink-2 mb-1 font-medium">How this page was made</h3>
        <ul className="text-ink-3 list-disc space-y-1 pl-5">
          {made.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
