import { edgeLensLabel } from "@/lib/news/labels";
import { validatedMd } from "@/lib/news/ai-validator";
import Link from "next/link";
import { flag } from "@/lib/flags";
import { ArticleBody } from "@/components/news/ArticleBody";
import { ExplainSimply } from "@/components/news/ExplainSimply";
import { MarketReaction } from "@/components/market/MarketReaction";
import { glossaryTermsIn } from "@/content/glossary";
import { relativeTime } from "@/lib/format/relative-time";
import { canonical } from "@/lib/seo";
import type { StoredAnalysis } from "@/lib/db/queries/analyses";
import type { NowRow } from "@/lib/market/markets-now";

const AST = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Qatar",
});

export const ANALYSIS_LABEL =
  "AI-generated analysis · Sources cited · Not investment advice.";

/**
 * A Mizaan Edge analysis piece (global repositioning §6.1): label, headline,
 * three takeaways, the sections, market-reaction chips from stored data (not
 * from the AI text), the lens, what to watch and the linked sources.
 */
export function AnalysisView({
  a: stored,
  reactions,
}: {
  a: StoredAnalysis;
  reactions: NowRow[];
}) {
  // Mizaan 2.0 (#12, #13): body and takeaways go through the post-generation
  // validator (weekdays from data, no unattributed voices).
  const a = flag("m2Ws1") ? validatedAnalysis(stored) : stored;
  const terms = glossaryTermsIn([a.title, ...a.takeaways, a.bodyMd].join("\n"));
  return (
    <div className="py-8">
      <span className="ours border-iris/25 bg-iris/10 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px]">
        <span aria-hidden>◆</span> Mizaan Edge ·{" "}
        {flag("m2Ws1")
          ? edgeLensLabel(a)
          : a.lens === "gulf"
            ? "Gulf impact"
            : "Global lens"}
      </span>
      <h1 className="t-h1 font-editorial text-ink mt-3 max-w-[28ch]">{a.title}</h1>
      <p className="text-ink-3 border-hairline mt-4 border-y py-3 text-[12px]">
        {ANALYSIS_LABEL} From {a.sources.length} cited{" "}
        {a.sources.length === 1 ? "report" : "reports"} ·{" "}
        <time dateTime={a.createdAt}>{AST.format(new Date(a.createdAt))} AST</time> ·{" "}
        {relativeTime(a.createdAt)}
      </p>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <article className="lg:col-span-8">
          {a.takeaways.length > 0 ? (
            <section
              aria-labelledby="takeaways-heading"
              className="border-hairline bg-surface-2 mb-6 rounded-[8px] border p-5"
            >
              <h2 id="takeaways-heading" className="t-micro text-ink-3 mb-2">
                Key takeaways
              </h2>
              <ul className="text-ink list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed">
                {a.takeaways.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </section>
          ) : null}
          <ExplainSimply terms={terms} />
          <MarketReaction
            rows={reactions}
            id="analysis-reaction-heading"
            headline={a.title}
          />
          <div className="mt-6">
            <ArticleBody md={a.bodyMd} />
          </div>
          <p className="text-ink-3 mt-6 text-[11px] leading-relaxed">
            Written by AI from the reports listed here and Mizaan&rsquo;s stored market
            data. Every figure and name was checked against those sources before
            publication; where sources disagree, the piece says so. Market-reaction
            values are the latest stored figures, not part of the AI text. Informational
            only, not investment advice; verify against the originals.
          </p>
          {flag("analysisV3") ? (
            <details className="border-hairline mt-3 rounded-[8px] border px-4 py-2 text-[12px]">
              <summary className="text-ink-2 cursor-pointer py-1 font-medium">
                How this was made
              </summary>
              <ul className="text-ink-3 mt-1 list-disc space-y-1 pl-5">
                <li>
                  Model: {a.model}, writing from {a.sources.length} cited{" "}
                  {a.sources.length === 1 ? "report" : "reports"} and stored market
                  data.
                </li>
                <li>
                  Checked before publication by fixed rules: structure, every figure and
                  named organisation traced to the reports or the data, no copied
                  passages, no forecasts the reports do not make, Mizaan&rsquo;s
                  editorial exclusions, and any disagreement between sources stated.
                </li>
                <li>
                  {a.status === "published"
                    ? "Result: every check passed, so it was published without a person editing it."
                    : "Result: held for review."}
                </li>
              </ul>
            </details>
          ) : null}
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px]">
            <Link href={`/news/${a.clusterSlug}`} className="text-brand">
              The story and its coverage <span aria-hidden>→</span>
            </Link>
            <Link
              href={`/corrections?url=${encodeURIComponent(canonical(`/analysis/${a.slug}`))}`}
              className="text-ink-3 hover:text-brand"
            >
              Report an error
            </Link>
          </p>
        </article>
        <aside className="lg:col-span-4">
          <h2 className="t-micro text-ink-3 mb-3">
            Sources · {a.sources.length} {a.sources.length === 1 ? "report" : "reports"}
          </h2>
          <ol className="border-hairline border-t">
            {a.sources.map((s, i) => (
              <li key={`${s.url}-${i}`} className="border-hairline border-b py-3">
                <div className="text-ink-2 text-[12px] font-medium">{s.source}</div>
                <span className="font-editorial text-ink mt-0.5 block text-[15px] leading-snug">
                  {s.title}
                </span>
                {s.url ? (
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-ink-3 hover:text-brand mt-1 inline-block text-[12px]"
                  >
                    Read at source <span aria-hidden>↗</span>
                  </a>
                ) : null}
              </li>
            ))}
          </ol>
          {a.conflicts.length > 0 ? (
            <p className="text-ink-3 mt-3 text-[12px]">
              Sources differ on: {a.conflicts.join("; ")}.
            </p>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

function validatedAnalysis(a: StoredAnalysis): StoredAnalysis {
  const input = {
    sourceTexts: a.sources.map((s) => s.title),
    eventTime: a.createdAt,
  };
  return {
    ...a,
    bodyMd: validatedMd(a.slug, { md: a.bodyMd, ...input }),
    takeaways: a.takeaways
      .map((t) => validatedMd(`${a.slug} takeaway`, { md: t, ...input }).trim())
      .filter((t) => t !== ""),
  };
}
