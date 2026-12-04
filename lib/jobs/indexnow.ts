import { getSnapshot, putSnapshot } from "@/lib/db/queries/snapshots";
import { flag } from "@/lib/flags";
import { isIndexNowConfigured, pingIndexNow } from "@/lib/indexnow";
import { readWire } from "@/lib/news/read";
import {
  INDEXNOW_SENT_KEY,
  storiesToPing,
  updatedSentLog,
  type SentLog,
} from "@/lib/seo/indexnow-plan";
import { SITE_URL } from "@/lib/site";

/**
 * v3 Phase 7B (`distV3`): after a cluster run, tell IndexNow (Bing, Yandex and
 * others) about stories that just became visible. Needs the flag AND
 * INDEXNOW_KEY; otherwise it does nothing. Each story is sent once (log in
 * the `snapshots` table). Returns how many URLs were accepted.
 */
export async function pingNewStories(now: number = Date.now()): Promise<number> {
  if (!flag("distV3") || !isIndexNowConfigured()) return 0;
  const sent = (await getSnapshot<SentLog>(INDEXNOW_SENT_KEY))?.payload ?? {};
  const slugs = storiesToPing(await readWire(), sent, now);
  if (slugs.length === 0) return 0;
  const base = SITE_URL.replace(/\/$/, "");
  const ok = await pingIndexNow(slugs.map((s) => `${base}/news/${s}`));
  if (!ok) {
    console.warn(
      `[indexnow] ping refused for ${slugs.length} URL(s); will retry next run`,
    );
    return 0;
  }
  await putSnapshot(INDEXNOW_SENT_KEY, updatedSentLog(sent, slugs, now), new Date(now));
  return slugs.length;
}
