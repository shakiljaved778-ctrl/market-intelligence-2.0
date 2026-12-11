import { cacheGet, cachePut } from "@/lib/cache/swr";
import { cleanProps, isEvent } from "@/lib/analytics/events";
import { flag } from "@/lib/flags";

/**
 * First-party event counter (master prompt §10.7): adds one to the day's
 * count for the event (and for its first property, e.g. feature=screener.csv).
 * Stores counts only — no address, no identifier, no cookie.
 */
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  if (!flag("m2Analytics")) return new Response(null, { status: 404 });
  const body = (await request.json().catch(() => null)) as {
    event?: string;
    props?: Record<string, unknown>;
  } | null;
  if (!body?.event || !isEvent(body.event)) return new Response(null, { status: 400 });
  const day = new Date().toISOString().slice(0, 10);
  const [k, v] = Object.entries(cleanProps(body.props))[0] ?? [];
  const keys = [
    `events:v1:${day}:${body.event}`,
    ...(k ? [`events:v1:${day}:${body.event}:${k}=${v}`] : []),
  ];
  for (const key of keys)
    await cachePut(key, 400 * 86_400, ((await cacheGet<number>(key)) ?? 0) + 1);
  return new Response(null, { status: 204 });
}
