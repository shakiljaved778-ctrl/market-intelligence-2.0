import { flag } from "@/lib/flags";

/**
 * v3 Phase 7B (`distV3`): the IndexNow key verification file. next.config.ts
 * rewrites `/<INDEXNOW_KEY>.txt` here, so the key file sits at the site root as
 * the protocol requires (it then covers every URL on the host). The key is
 * public by design; it only proves the pings come from this site. 404 unless
 * the flag is on and the key is set.
 */
export const dynamic = "force-dynamic";

export function GET() {
  const key = process.env.INDEXNOW_KEY?.trim();
  if (!flag("distV3") || !key) return new Response("Not found", { status: 404 });
  return new Response(key, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
