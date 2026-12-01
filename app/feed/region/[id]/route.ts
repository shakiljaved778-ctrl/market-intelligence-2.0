import { REGION_PAGES, inRegion } from "@/content/home-rails";
import { flag } from "@/lib/flags";
import { readWire } from "@/lib/news/read";
import { rssResponse, rssXml } from "@/lib/rss";
import { SITE_URL as SITE } from "@/lib/site";

// Per-region RSS (global repositioning §8.2): /feed/region/qatar, /feed/region/gcc …
// The same ranked stories as the region page. 404 for an unknown region.
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const r = REGION_PAGES.find((x) => x.id === id);
  if (!r || !flag("globalV2")) return new Response("Not found", { status: 404 });
  const clusters = (await readWire())
    .filter((c) => c.section !== "eureka" && r.buckets.some((b) => inRegion(c, b)))
    .slice(0, 50);
  return rssResponse(
    rssXml({
      title: `Mizaan Intelligence — ${r.title}`,
      link: `${SITE}/region/${r.id}`,
      description: r.blurb,
      clusters,
    }),
  );
}
