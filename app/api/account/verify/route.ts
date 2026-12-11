import { cacheGet, cachePut } from "@/lib/cache/swr";
import { noAdsCookie, sessionCookie } from "@/lib/account/session";
import { accountStore } from "@/lib/account/store";
import { accountsSecret, readLoginToken, tokenId } from "@/lib/account/tokens";
import { flag } from "@/lib/flags";

/**
 * Mizaan 2.0 §10.1: open a sign-in link. A valid, unused link creates the
 * account if needed, sets the session cookie and goes to /account. A link
 * works once: its id is kept in KV until it would have expired anyway.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function redirect(path: string, ...cookies: string[]): Response {
  const headers = new Headers({ Location: path, "Cache-Control": "no-store" });
  for (const c of cookies) headers.append("Set-Cookie", c);
  return new Response(null, { status: 303, headers });
}

export async function GET(request: Request): Promise<Response> {
  if (!flag("m2Accounts")) return new Response("Not found", { status: 404 });
  const token = new URL(request.url).searchParams.get("token") ?? "";
  const secret = accountsSecret();
  const store = await accountStore();
  if (!secret || !store) return redirect("/account?error=unavailable");
  const email = readLoginToken(token, secret);
  if (!email) return redirect("/account?error=expired");
  const used = `account:used:${tokenId(token)}`;
  if (await cacheGet<number>(used)) return redirect("/account?error=used");
  await cachePut(used, 20 * 60, 1);
  try {
    const { account, created } = await store.upsertUser(email);
    return redirect(
      created ? "/account?welcome=1" : "/account",
      sessionCookie(account.id, secret),
      noAdsCookie(account.plan),
    );
  } catch {
    return redirect("/account?error=unavailable");
  }
}
