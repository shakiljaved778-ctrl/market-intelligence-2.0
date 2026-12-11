import Link from "next/link";
import { sectionMeta } from "@/lib/curation/section";
import { relativeTime } from "@/lib/format/relative-time";
import type { BriefEntry } from "@/lib/briefing-body";

/**
 * Mizaan 2.0 (§8.7): a briefing's top stories in full — rank, headline,
 * section, sources and time, the source's line and the opening of the
 * labelled AI summary. Stories after the top five are listed by headline.
 */
export function BriefEntries({
  entries,
  top = 5,
  ai = true,
}: {
  entries: BriefEntry[];
  top?: number;
  /** False where the page carries no AI text (the Evening Wrap, owner decision 2026-11-30). */
  ai?: boolean;
}) {
  const lead = entries.slice(0, top);
  const rest = entries.slice(top);
  return (
    <div className="not-prose">
      <ol className="space-y-6">
        {lead.map((e, i) => (
          <li key={e.slug} className="border-hairline border-b pb-5 last:border-0">
            <p className="t-micro text-ink-3">
              <span className="tnum text-signal-strong">{i + 1}</span> ·{" "}
              {sectionMeta(e.section).label} ·{" "}
              <span className="text-signal-strong tnum">
                {e.sourceCount} {e.sourceCount === 1 ? "source" : "sources"}
              </span>{" "}
              · {relativeTime(e.eventTime)}
            </p>
            <h3 className="story-title text-ink mt-1 font-sans text-[18px] leading-snug font-bold">
              <Link href={`/news/${e.slug}`} className="hover:text-brand">
                {e.title}
              </Link>
            </h3>
            {e.dek ? (
              <p className="text-ink-2 mt-1.5 text-[14px] leading-relaxed">{e.dek}</p>
            ) : null}
            {ai && e.lede ? (
              <div className="mt-2.5">
                <p className="t-micro text-signal-strong">
                  AI-written summary · from cited sources
                </p>
                <p className="font-editorial text-ink mt-1 text-[16px] leading-[1.65]">
                  {e.lede}
                </p>
              </div>
            ) : null}
            <p className="mt-2 text-[13px]">
              <Link href={`/news/${e.slug}`} className="text-brand">
                Read the story and its sources →
              </Link>
            </p>
          </li>
        ))}
      </ol>
      {rest.length > 0 ? (
        <>
          <p className="t-micro text-ink-3 mt-6 mb-2">Also in this window</p>
          <ul className="space-y-1.5 text-[14px]">
            {rest.map((e) => (
              <li key={e.slug}>
                <Link href={`/news/${e.slug}`} className="text-ink hover:text-brand">
                  {e.title}
                </Link>{" "}
                <span className="text-ink-3 text-[12px]">
                  · {e.sourceCount} {e.sourceCount === 1 ? "source" : "sources"}
                </span>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
