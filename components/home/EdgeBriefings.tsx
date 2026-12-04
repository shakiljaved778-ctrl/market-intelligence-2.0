import Link from "next/link";
import { buildBriefing } from "@/lib/briefing";
import type { WireCluster } from "@/lib/news/read";
import { dohaDate, eveningWrapStories, lastMorningCutoff } from "@/lib/wraps";

/**
 * v3 Phase 4 (L8 for Mizaan Edge, `analysisV3`): the Morning Brief and the
 * Evening Wrap shown inline — their own top stories, which are chosen by fixed
 * rules from the ranked wire — instead of bare links. Each block is omitted
 * when it has no stories.
 */
export async function EdgeBriefings({
  clusters,
  now,
}: {
  clusters: WireCluster[];
  now: number;
}) {
  const morningDate = dohaDate(lastMorningCutoff(now));
  const morning = await buildBriefing(morningDate).catch(() => null);
  const evening = eveningWrapStories(clusters, now);
  const blocks = [
    {
      id: "morning",
      title: "Morning Brief",
      note: `${morningDate} · to 07:00 Doha`,
      href: "/briefing",
      stories: (morning?.topStories ?? []).slice(0, 4),
    },
    {
      id: "evening",
      title: "Evening Wrap",
      note: "since this morning's brief",
      href: "/briefing/evening",
      stories: evening.today.slice(0, 4),
    },
  ].filter((b) => b.stories.length > 0);
  if (blocks.length === 0) return null;
  return (
    <div className="mb-4 grid grid-cols-1 gap-6 md:grid-cols-2">
      {blocks.map((b) => (
        <div
          key={b.id}
          className="border-hairline bg-surface rounded-[10px] border p-5"
        >
          <p className="flex items-baseline justify-between gap-2">
            <Link
              href={b.href}
              className="text-ink hover:text-brand text-[15px] font-semibold"
            >
              {b.title}
            </Link>
            <span className="t-micro text-ink-3">{b.note}</span>
          </p>
          <ol className="mt-3 space-y-2">
            {b.stories.map((s, i) => (
              <li key={s.slug} className="flex gap-3 text-[14px] leading-snug">
                <span className="tnum text-ink-3 w-4 shrink-0">{i + 1}</span>
                <Link href={`/news/${s.slug}`} className="text-ink hover:text-brand">
                  {s.title}
                </Link>
              </li>
            ))}
          </ol>
          <p className="text-ink-3 mt-3 text-[11px]">
            Chosen by fixed rules from the ranked wire ·{" "}
            <Link href={b.href} className="text-brand">
              Full {b.title.toLowerCase()} <span aria-hidden>→</span>
            </Link>
          </p>
        </div>
      ))}
    </div>
  );
}
