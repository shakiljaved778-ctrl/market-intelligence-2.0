import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GroupPage } from "@/components/news/GroupPage";
import { readReactionRows } from "@/components/market/MarketReaction";
import { REGION_RAILS, inRegion } from "@/content/home-rails";
import { getDisplayCurrency } from "@/lib/currency/server";
import { flag } from "@/lib/flags";
import { pageOf } from "@/lib/news/paginate";
import { readWire } from "@/lib/news/read";
import { canonical } from "@/lib/seo";

interface Params {
  params: Promise<{ id: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

const TITLES: Record<string, string> = {
  global: "Global markets and finance news",
  qatar: "Qatar markets and business news",
  uae: "UAE markets and business news",
  saudi: "Saudi Arabia markets and business news",
  "middle-east": "Middle East markets and business news",
};

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const r = REGION_RAILS.find((x) => x.id === id);
  if (!r || !flag("globalV2")) return {};
  return {
    title: TITLES[r.id] ?? r.label,
    description: r.blurb,
    alternates: { canonical: canonical(`/region/${r.id}`) },
  };
}

export const dynamic = "force-dynamic";

/** Region landing page (global repositioning Phase 5). */
export default async function RegionPage({ params, searchParams }: Params) {
  const { id } = await params;
  const r = REGION_RAILS.find((x) => x.id === id);
  if (!r || !flag("globalV2")) notFound();
  const sp = (await searchParams) ?? {};
  const [wire, currency] = await Promise.all([readWire(), getDisplayCurrency()]);
  const stories = wire.filter((c) => c.section !== "eureka" && inRegion(c, r.bucket));
  const page = pageOf(stories, typeof sp.page === "string" ? sp.page : null);
  return (
    <GroupPage
      kicker={`Region · ${r.label}`}
      title={TITLES[r.id] ?? r.label}
      blurb={r.blurb}
      page={page}
      basePath={`/region/${r.id}`}
      market={await readReactionRows(r.marketKeys, currency)}
    />
  );
}
