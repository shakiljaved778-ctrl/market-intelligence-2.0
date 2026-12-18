import { flag } from "@/lib/flags";
import { edgeLensLabel } from "@/lib/news/labels";
import { validatedMd } from "@/lib/news/ai-validator";
import Link from "next/link";
import { listAnalyses } from "@/lib/news/analyses";
import { relativeTime } from "@/lib/format/relative-time";

/** Analysis shown on the homepage only while it is this fresh. */
export const EDGE_MAX_AGE_H = 72;

/**
 * Homepage "Mizaan Edge" band (global repositioning Phase 4): the latest
 * published analysis pieces, labelled as AI analysis. Omitted when none is fresh.
 */
export async function EdgeBand({ heading = true }: { heading?: boolean } = {}) {
  const now = Date.now();
  const pieces = (await listAnalyses(6))
    .filter((a) => now - Date.parse(a.createdAt) <= EDGE_MAX_AGE_H * 3_600_000)
    .slice(0, 3);
  if (pieces.length === 0) return null;
  const list = (
    <ul
      className={`grid grid-cols-1 gap-6 ${heading ? "lg:grid-cols-3" : "mb-4 md:grid-cols-2"}`}
    >
      {pieces.map((a) => (
        <li
          key={a.slug}
          className="border-hairline bg-surface rounded-[10px] border p-5"
        >
          <p className="ours t-micro inline-flex items-center gap-1.5">
            <span aria-hidden>◆</span> AI analysis ·{" "}
            {flag("m2Ws1")
              ? edgeLensLabel(a)
              : a.lens === "gulf"
                ? "Gulf impact"
                : "Global lens"}
          </p>
          <Link
            href={`/analysis/${a.slug}`}
            className="text-ink hover:text-brand mt-2 block font-sans text-[17px] leading-snug font-bold"
          >
            {a.title}
          </Link>
          {flag("m2Ws1") && a.takeaways[0] ? (
            // Mizaan 2.0 (#20): the lead takeaway, two lines, through the
            // AI-text validator.
            <p className="text-ink-2 mt-2 line-clamp-2 text-[14px] leading-snug">
              {validatedMd(`${a.slug} band`, {
                md: a.takeaways[0],
                sourceTexts: a.sources.map((x) => x.title),
                eventTime: a.createdAt,
              }).trim()}
            </p>
          ) : null}
          <p className="text-ink-3 mt-2 text-[12px]">
            {a.sources.length} cited {a.sources.length === 1 ? "report" : "reports"} ·{" "}
            {relativeTime(a.createdAt)}
          </p>
        </li>
      ))}
    </ul>
  );
  if (!heading) return list;
  return (
    <section aria-labelledby="edge-heading" className="mb-10">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 id="edge-heading" className="t-h3 font-editorial text-ink">
          Mizaan Edge
        </h2>
        <Link href="/analysis" className="text-brand text-[12px]">
          All analysis <span aria-hidden>→</span>
        </Link>
      </div>
      {list}
    </section>
  );
}
