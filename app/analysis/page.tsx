import { edgeLensLabel } from "@/lib/news/labels";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { flag } from "@/lib/flags";
import { PageHeader } from "@/components/layout/PageHeader";
import { ANALYSIS_LABEL } from "@/components/news/AnalysisView";
import { listAnalyses } from "@/lib/news/analyses";
import { relativeTime } from "@/lib/format/relative-time";
import { canonical } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Mizaan Edge analysis",
  description:
    "AI-generated analysis from cited reports (two or more wherever possible) and stored market data: what happened, why it matters, the Gulf or global angle, and what to watch.",
  alternates: { canonical: canonical("/analysis") },
};

export const dynamic = "force-dynamic";

/** Mizaan Edge index (global repositioning Phase 4): published pieces only. */
export default async function AnalysisIndex() {
  if (!flag("globalV2")) notFound();
  const pieces = await listAnalyses(24);
  return (
    <div className="pb-8">
      <div className="header-band bleed">
        <div className="mx-auto max-w-[1280px] px-4 py-8">
          <PageHeader
            kicker="Mizaan Edge"
            title="Analysis"
            subtitle={`What happened, why it matters, how markets reacted and what it means for the Gulf — or, for Gulf stories, for global investors. ${ANALYSIS_LABEL}`}
          />
        </div>
      </div>
      {pieces.length === 0 ? (
        <p className="border-hairline text-ink-3 mt-10 rounded-[10px] border px-4 py-6 text-[13px]">
          No analysis has been published yet. Pieces appear here once they pass the
          verification checks.
        </p>
      ) : (
        <ul className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          {pieces.map((a) => (
            <li
              key={a.slug}
              className="border-hairline bg-surface rounded-[10px] border p-5"
            >
              <p className="t-micro text-ink-3">
                {flag("m2Ws1")
                  ? edgeLensLabel(a)
                  : a.lens === "gulf"
                    ? "Gulf impact"
                    : "Global lens"}{" "}
                · {relativeTime(a.createdAt)}
              </p>
              <Link
                href={`/analysis/${a.slug}`}
                className="text-ink hover:text-brand mt-2 block font-sans text-[18px] leading-snug font-bold"
              >
                {a.title}
              </Link>
              {a.takeaways[0] ? (
                <p className="text-ink-2 mt-2 text-[14px] leading-relaxed">
                  {a.takeaways[0]}
                </p>
              ) : null}
              <p className="text-ink-3 mt-3 text-[12px]">
                From {a.sources.length} cited{" "}
                {a.sources.length === 1 ? "report" : "reports"}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
