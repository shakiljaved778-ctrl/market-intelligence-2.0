import Link from "next/link";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { PageHeader } from "@/components/layout/PageHeader";
import { Wire } from "@/components/news/Wire";
import { MarketReaction } from "@/components/market/MarketReaction";
import type { NowRow } from "@/lib/market/markets-now";
import type { Page } from "@/lib/news/paginate";
import type { WireCluster } from "@/lib/news/read";
import type { BreadcrumbItem } from "@/lib/seo";

/**
 * Landing page for a region or sector grouping (global repositioning Phase 5):
 * the ranked stories in the grouping, the stored market values that matter for
 * it, and plain prev/next pages. Presentation only.
 */
export function GroupPage({
  kicker,
  title,
  blurb,
  page,
  basePath,
  market,
  crumbs,
}: {
  kicker: string;
  title: string;
  blurb: string;
  page: Page<WireCluster>;
  basePath: string;
  market: NowRow[];
  /** v3 Phase 6 B1 (layoutV3): the visible breadcrumb trail, when shown. */
  crumbs?: BreadcrumbItem[];
}) {
  return (
    <div className="pb-8">
      <div className="header-band bleed">
        <div className="mx-auto max-w-[1280px] px-4 py-8">
          {crumbs ? <Breadcrumbs items={crumbs} /> : null}
          <PageHeader kicker={kicker} title={title} subtitle={blurb} />
          <MarketReaction rows={market} id="group-market-heading" />
        </div>
      </div>
      <div className="mt-8">
        <Wire clusters={page.items} />
      </div>
      {page.pages > 1 ? (
        <nav
          aria-label="Pages"
          className="mt-8 flex items-center justify-between text-[13px]"
        >
          {page.page > 1 ? (
            <Link href={`${basePath}?page=${page.page - 1}`} className="text-brand">
              <span aria-hidden>←</span> Newer
            </Link>
          ) : (
            <span />
          )}
          <span className="text-ink-3 tnum">
            Page {page.page} of {page.pages}
          </span>
          {page.page < page.pages ? (
            <Link href={`${basePath}?page=${page.page + 1}`} className="text-brand">
              Older <span aria-hidden>→</span>
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
      <p className="text-ink-3 mt-6 text-[12px]">
        Stories are grouped by Mizaan&rsquo;s keyword rules and ranked by coverage and
        market moves. Story summaries are AI-written from cited sources. Informational
        only, not investment advice.
      </p>
    </div>
  );
}
