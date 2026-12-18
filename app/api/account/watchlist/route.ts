import { z } from "zod";
import { json, requireAccount, sameOrigin } from "@/lib/account/api";
import { checkWatchlist, cleanListName, cleanSymbols } from "@/lib/account/limits";

/** Mizaan 2.0 §10.2: the signed-in reader's saved watchlists. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const s = await requireAccount();
  if ("error" in s) return s.error;
  return json({ items: await s.store.watchlist(s.account.id) });
}

const Body = z.object({
  list: z.string().optional(),
  symbols: z.array(z.string()).max(500),
});

/** Replace one list with `symbols` (in order). An empty list removes it. */
export async function PUT(request: Request): Promise<Response> {
  const s = await requireAccount();
  if ("error" in s) return s.error;
  if (!sameOrigin(request)) return json({ error: "Bad origin." }, 403);
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: "Bad request." }, 400);
  const list = cleanListName(parsed.data.list);
  if (!list)
    return json({ error: "Use letters, numbers and spaces for a list name." }, 400);
  const symbols = cleanSymbols(parsed.data.symbols);
  const current = await s.store.watchlist(s.account.id);
  const others = current.filter((w) => w.list !== list);
  const check = checkWatchlist({ plan: s.account.plan }, others, list, symbols);
  if (symbols.length > 0 && !check.ok) return json({ error: check.reason }, 403);
  await s.store.setWatchlist(s.account.id, list, symbols);
  return json({ items: await s.store.watchlist(s.account.id) });
}
