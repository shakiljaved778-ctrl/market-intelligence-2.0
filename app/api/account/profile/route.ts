import { z } from "zod";
import { json, requireAccount, sameOrigin } from "@/lib/account/api";
import { cleanNewsletters } from "@/lib/account/limits";

/** Mizaan 2.0 §10.1: the signed-in reader's newsletter preferences. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({ newsletters: z.array(z.string()).max(20) });

export async function PUT(request: Request): Promise<Response> {
  const s = await requireAccount();
  if ("error" in s) return s.error;
  if (!sameOrigin(request)) return json({ error: "Bad origin." }, 403);
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "Bad request." }, 400);
  const newsletters = cleanNewsletters(parsed.data.newsletters);
  await s.store.setNewsletters(s.account.id, newsletters);
  return json({ newsletters });
}
