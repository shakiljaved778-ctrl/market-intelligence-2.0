import Link from "next/link";
import { WatchGrid } from "@/components/video/WatchGrid";
import { readOfficialPlaylists } from "@/lib/videos/playlists";
import { pickVideoStrip, readVideos } from "@/lib/videos/read";

/**
 * v3 Phase 5 (`videoV3`): the homepage "Watch" rail — the newest official
 * video from each channel (four), or each channel's latest-uploads card when
 * no dated videos are stored. Omitted when there is nothing to show.
 */
export async function HomeWatch() {
  const [videos, playlists] = await Promise.all([
    readVideos(24).catch(() => []),
    readOfficialPlaylists().catch(() => []),
  ]);
  const strip = pickVideoStrip(videos, 4);
  const cards = strip.length > 0 ? [] : playlists.slice(0, 3);
  if (strip.length === 0 && cards.length === 0) return null;
  return (
    <section aria-labelledby="watch-heading" className="mb-10">
      <div className="mb-3 flex items-baseline justify-between">
        <h2 id="watch-heading" className="t-h3 font-editorial text-ink">
          Watch
        </h2>
        <Link href="/videos" className="text-brand text-[12px]">
          All videos <span aria-hidden>→</span>
        </Link>
      </div>
      <WatchGrid videos={strip} playlists={cards} />
    </section>
  );
}
