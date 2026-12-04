import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { GroupPage } from "@/components/news/GroupPage";
import { SECTOR_RAILS } from "@/content/home-rails";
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
  const s = SECTOR_RAILS.find((x) => x.id === id);
  if (!s || !flag("globalV2")) return {};
  return {
    title: `${s.label} news`,
    description: s.blurb,
    alternates: { canonical: canonical(`/sector/${s.id}`) },
  };
}

export const dynamic = "force-dynamic";

/** Sector landing page (global repositioning Phase 5). */
export default async function SectorPage({ params, searchParams }: Params) {
  const { id } = await params;
  const s = SECTOR_RAILS.find((x) => x.id === id);
  if (!s || !flag("globalV2")) notFound();
  const sp = (await searchParams) ?? {};
  const stories = (await readWire()).filter(
    (c) => c.section !== "eureka" && s.match(c),
  );
  return (
    <GroupPage
      kicker={`Sector · ${s.label}`}
      title={`${s.label} news`}
      blurb={s.blurb}
      page={pageOf(stories, typeof sp.page === "string" ? sp.page : null)}
      basePath={`/sector/${s.id}`}
      market={[]}
      crumbs={
        flag("layoutV3")
          ? [
              { name: "Home", path: "/" },
              { name: s.label, path: `/sector/${s.id}` },
            ]
          : undefined
      }
    />
  );
}
