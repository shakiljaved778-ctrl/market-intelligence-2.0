import { NoData } from "@/components/market/Provenance";
import { WatchGrid } from "@/components/video/WatchGrid";
import { loadVideoChannels } from "@/lib/videos/channels";
import { hubRails, videoListLd } from "@/lib/videos/hub";
import type { OfficialPlaylist } from "@/lib/videos/playlists";
import type { VideoItem } from "@/lib/videos/read";

/**
 * v3 Phase 5 (`videoV3`): the /videos hub as rails — central banks, Gulf
 * markets, markets and exchanges, global institutions — with schema.org
 * VideoObject data for every video whose upload date is known.
 */
export function VideoHub({
  videos,
  playlists,
}: {
  videos: VideoItem[];
  playlists: OfficialPlaylist[];
}) {
  const rails = hubRails(loadVideoChannels(), videos, playlists);
  const ld = videoListLd(videos);
  if (rails.length === 0)
    return (
      <div className="mt-8">
        <NoData>No official video channels are configured.</NoData>
      </div>
    );
  return (
    <>
      {ld ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }}
        />
      ) : null}
      {rails.map((r) => (
        <section key={r.id} aria-labelledby={`rail-${r.id}`} className="mt-10">
          <h2 id={`rail-${r.id}`} className="t-h3 font-editorial text-ink mb-3">
            {r.label}
          </h2>
          <WatchGrid videos={r.videos} playlists={r.playlists} />
        </section>
      ))}
      {videos.length === 0 ? (
        <p className="text-ink-3 mt-6 text-[11px]">
          Each card shows an institution&rsquo;s newest upload and plays its channel in
          YouTube&rsquo;s own player. Upload dates, single videos and links from stories
          appear once a YouTube Data API key is set.
        </p>
      ) : null}
    </>
  );
}
