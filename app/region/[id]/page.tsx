import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GroupPage } from "@/components/news/GroupPage";
import { readReactionRows } from "@/components/market/MarketReaction";
import { REGION_PAGES, inRegion } from "@/content/home-rails";
import { getDisplayCurrency } from "@/lib/currency/server";
import { flag } from "@/lib/flags";
import { pageOf } from "@/lib/news/paginate";
import { readWire } from "@/lib/news/read";
import { canonical } from "@/lib/seo";

interface Params {
  params: Promise<{ id: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const r = REGION_PAGES.find((x) => x.id === id);
  if (!r || !flag("globalV2")) return {};
  return {
    title: r.title,
    description: r.blurb,
    alternates: {
      canonical: canonical(`/region/${r.id}`),
      types: { "application/rss+xml": canonical(`/feed/region/${r.id}`) },
    },
  };
}

export const dynamic = "force-dynamic";

/** Region landing page (global repositioning Phase 5). */
export default async function RegionPage({ params, searchParams }: Params) {
  const { id } = await params;
  const r = REGION_PAGES.find((x) => x.id === id);
  if (!r || !flag("globalV2")) notFound();
  const sp = (await searchParams) ?? {};
  const [wire, currency] = await Promise.all([readWire(), getDisplayCurrency()]);
  const stories = wire.filter(
    (c) => c.section !== "eureka" && r.buckets.some((b) => inRegion(c, b)),
  );
  const page = pageOf(stories, typeof sp.page === "string" ? sp.page : null);
  return (
    <GroupPage
      kicker={`Region · ${r.label}`}
      title={r.title}
      blurb={r.blurb}
      page={page}
      basePath={`/region/${r.id}`}
      market={await readReactionRows(r.marketKeys, currency)}
      crumbs={
        flag("layoutV3")
          ? [
              { name: "Home", path: "/" },
              { name: r.label, path: `/region/${r.id}` },
            ]
          : undefined
      }
    />
  );
}
