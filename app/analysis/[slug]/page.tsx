import { flag } from "@/lib/flags";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleBody } from "@/components/news/ArticleBody";
import { KeyTakeaways } from "@/components/news/KeyTakeaways";
import { CoverArt } from "@/components/news/CoverArt";
import { readOriginal } from "@/lib/news/originals";
import { readAnalysis } from "@/lib/news/analyses";
import { AnalysisView } from "@/components/news/AnalysisView";
import { readReactionRows } from "@/components/market/MarketReaction";
import { getDisplayCurrency } from "@/lib/currency/server";
import { relativeTime } from "@/lib/format/relative-time";
import { analysisArticleLd, canonical, graph, ogImage } from "@/lib/seo";

interface Params {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const o = await readOriginal(slug);
  if (!o) {
    // A Mizaan Edge analysis piece (global repositioning Phase 4).
    const a = await readAnalysis(slug);
    if (!a) return { title: "Not found", robots: { index: false } };
    const image = ogImage(a.title, "Mizaan Edge analysis");
    return {
      title: `${a.title} | Mizaan Edge`,
      description: a.takeaways[0] ?? a.title,
      alternates: { canonical: canonical(`/analysis/${a.slug}`) },
      openGraph: { type: "article", title: a.title, images: [image] },
      twitter: { card: "summary_large_image", title: a.title, images: [image] },
    };
  }
  return {
    title: `${o.title} | Mizaan Original`,
    description: o.dek,
    alternates: { canonical: canonical(`/analysis/${o.slug}`) },
  };
}

const AST = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Qatar",
});

/**
 * A Mizaan Original (owner request, 2026-11-20): a broad, AI-written overview
 * synthesised from the cited reports listed below — labelled as such, with
 * every source linked (§10, §17).
 */
export default async function OriginalPage({ params }: Params) {
  const { slug } = await params;
  const o = await readOriginal(slug);
  if (!o) {
    const a = await readAnalysis(slug);
    if (!a) notFound();
    const reactions = await readReactionRows(a.marketKeys, await getDisplayCurrency());
    const ld = graph(
      analysisArticleLd({
        headline: a.title,
        description: a.takeaways[0] ?? null,
        path: `/analysis/${a.slug}`,
        datePublished: a.createdAt,
        sources: a.sources.map((x) => x.url).filter(Boolean),
      }),
    );
    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }}
        />
        <AnalysisView a={a} reactions={reactions} />
      </>
    );
  }

  const ld = graph(
    analysisArticleLd({
      headline: o.title,
      description: o.dek,
      path: `/analysis/${o.slug}`,
      datePublished: o.publishedAt,
      sources: o.sources.map((x) => x.url).filter(Boolean),
      imageUrl: o.coverUrl,
    }),
  );
  return (
    <div className="py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }}
      />
      <figure className="mb-6">
        <div className="border-line bg-surface aspect-[16/6] w-full overflow-hidden rounded-[14px] border">
          <CoverArt
            section="markets"
            seed={o.slug}
            imageUrl={o.coverUrl}
            alt={flag("m2Ws4") ? `Illustration: ${o.title}` : undefined}
            feature={{ place: "Global markets" }}
            className="h-full w-full"
          />
        </div>
        {o.coverCredit && o.coverCreditUrl ? (
          <figcaption className="text-text-low mt-1.5 text-[11px]">
            Photo:{" "}
            <a
              href={o.coverCreditUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-text-mid"
            >
              {o.coverCredit}
            </a>{" "}
            / Pexels
          </figcaption>
        ) : null}
      </figure>

      <span className="ours border-iris/25 bg-iris/10 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px]">
        <span aria-hidden>◆</span> Mizaan Original · Global markets
      </span>
      <h1 className="t-h1 font-editorial text-ink mt-3 max-w-[24ch]">{o.title}</h1>
      <p className="text-ink-2 mt-3 max-w-[68ch] text-[18px] leading-relaxed">
        {o.dek}
      </p>
      <p className="text-ink-3 border-hairline mt-4 border-y py-3 text-[12px]">
        AI-written overview from {o.sources.length} cited reports ·{" "}
        <time dateTime={o.publishedAt}>{AST.format(new Date(o.publishedAt))} AST</time>{" "}
        · {relativeTime(o.publishedAt)}
      </p>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <article className="lg:col-span-8">
          <KeyTakeaways md={o.bodyMd} />
          <ArticleBody md={o.bodyMd} />
          <p className="text-ink-3 mt-6 text-[11px] leading-relaxed">
            Written by AI from the cited reports listed here — original text, not copied
            from any source, with every figure checked against those reports.
            Informational only, not investment advice; verify against the originals.
          </p>
          <p className="mt-3 text-[13px]">
            <Link
              href={`/corrections?url=${encodeURIComponent(canonical(`/analysis/${o.slug}`))}`}
              className="text-ink-3 hover:text-brand"
            >
              Report an error
            </Link>
          </p>
        </article>
        <aside className="lg:col-span-4">
          <h2 className="t-micro text-ink-3 mb-3">
            Sources · {o.sources.length} reports
          </h2>
          <ol className="border-hairline border-t">
            {o.sources.map((s, i) => (
              <li key={`${s.url}-${i}`} className="border-hairline border-b py-3">
                <div className="text-ink-2 text-[12px] font-medium">{s.source}</div>
                {s.slug ? (
                  <Link
                    href={`/news/${s.slug}`}
                    className="font-editorial text-ink hover:text-brand mt-0.5 block text-[15px] leading-snug"
                  >
                    {s.title}
                  </Link>
                ) : (
                  <span className="font-editorial text-ink mt-0.5 block text-[15px] leading-snug">
                    {s.title}
                  </span>
                )}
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
        </aside>
      </div>
    </div>
  );
}
