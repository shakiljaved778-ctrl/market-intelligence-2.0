import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MarketReaction, readReactionRows } from "@/components/market/MarketReaction";
import { AutoRefresh } from "@/components/news/AutoRefresh";
import { KeyTakeaways } from "@/components/news/KeyTakeaways";
import { liveEditorialIds } from "@/content/editorial";
import { getDisplayCurrency } from "@/lib/currency/server";
import { formatAst } from "@/lib/format/datetime";
import { flag } from "@/lib/flags";
import { mentionedMarkets } from "@/lib/market/reaction";
import { itemsByKey } from "@/lib/market/markets-now-read";
import { isDeveloping, LIVE_REFRESH_S, timeline } from "@/lib/news/live-page";
import { readCluster } from "@/lib/news/read";
import { canonical } from "@/lib/seo";

/**
 * v3 Phase 3 (part B, `contentV3`): live coverage of a developing story. The
 * timeline is the story's reports as they arrive — headline, short summary,
 * source, time and link, never article text. Key facts come from the AI brief
 * (labelled). The page re-renders every LIVE_REFRESH_S seconds while the
 * story is still developing.
 */
type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const d = flag("contentV3") ? await readCluster(slug) : null;
  if (!d) return { title: "Not found" };
  return {
    title: `Live: ${d.cluster.title}`,
    description: `Updates on ${d.cluster.title}, from ${d.members.length} reports, newest first.`,
    // The story page is the canonical version of the story.
    alternates: { canonical: canonical(`/news/${d.cluster.slug}`) },
  };
}

export default async function LivePage({ params }: Params) {
  if (!flag("contentV3")) notFound();
  const { slug } = await params;
  const detail = await readCluster(slug);
  if (!detail) notFound();
  const { cluster, members, body } = detail;
  const now = Date.now();
  const live = isDeveloping(cluster, members, now, liveEditorialIds(now));
  const updates = timeline(members);
  const currency = await getDisplayCurrency();
  const reactions = await readReactionRows(
    itemsByKey(mentionedMarkets(cluster.section, cluster.title, cluster.dek)).map(
      (i) => i.key,
    ),
    currency,
  );

  return (
    <div className="mx-auto max-w-[880px] pt-8 pb-12">
      {live ? <AutoRefresh seconds={LIVE_REFRESH_S} /> : null}
      <p className="t-micro text-ink-3 inline-flex items-center gap-2">
        {live ? (
          <>
            <span className="live-dot inline-block" aria-hidden />
            Live · updates every minute
          </>
        ) : (
          "Coverage · no new reports in the last few hours"
        )}
      </p>
      <h1 className="text-ink mt-2 font-sans text-3xl leading-tight font-bold tracking-tight">
        {cluster.title}
      </h1>
      <p className="text-ink-3 mt-2 text-[12px]">
        {updates.length} {updates.length === 1 ? "report" : "reports"}
        {updates[0] ? (
          <>
            {" "}
            · latest{" "}
            <time dateTime={updates[0].publishedAt}>
              {formatAst(updates[0].publishedAt)} AST
            </time>
          </>
        ) : null}{" "}
        ·{" "}
        <Link href={`/news/${cluster.slug}`} className="text-brand">
          Full story
        </Link>
      </p>

      {body ? (
        <div className="mt-6">
          <p className="text-signal-strong mb-2 text-[11px] font-medium">
            <span aria-hidden>◆</span> Key facts · AI-written from the cited reports
          </p>
          <KeyTakeaways md={body.md} />
        </div>
      ) : null}

      <MarketReaction rows={reactions} />

      <h2 className="t-micro text-ink-3 mt-8 mb-2">Updates, newest first</h2>
      <ol className="border-hairline border-t">
        {updates.map((m) => (
          <li key={m.url} className="border-hairline flex gap-4 border-b py-3">
            <time
              dateTime={m.publishedAt}
              className="tnum text-ink-3 w-28 shrink-0 text-[12px]"
            >
              {formatAst(m.publishedAt)}
            </time>
            <div className="min-w-0">
              <p className="text-ink-2 text-[12px] font-medium">{m.sourceName}</p>
              <h3 className="text-ink mt-0.5 text-[16px] leading-snug font-semibold">
                {m.headline}
              </h3>
              {m.dek ? <p className="text-ink-2 mt-1 text-[13px]">{m.dek}</p> : null}
              <a
                href={m.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-ink-3 hover:text-brand mt-1 inline-block text-[12px]"
              >
                Read at source <span aria-hidden>↗</span>
              </a>
            </div>
          </li>
        ))}
      </ol>
      <p className="text-ink-3 mt-3 text-[11px]">
        Headlines and short summaries only, each linked to its source. Informational
        only, not investment advice.
      </p>
    </div>
  );
}
