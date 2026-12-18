import { cookies } from "next/headers";
import { notFound } from "@/lib/account/api";
import { noAdsCookie, sessionCookie } from "@/lib/account/session";
import { accountStore } from "@/lib/account/store";
import { accountsSecret, readOauthState } from "@/lib/account/tokens";
import { flag } from "@/lib/flags";
import { googleEmail } from "@/lib/providers/google-oauth";
import { SITE_URL } from "@/lib/site";

/** Mizaan 2.0 §10.1: Google's redirect back after sign-in. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function back(path: string, ...cookies: string[]): Response {
  const headers = new Headers({ Location: path, "Cache-Control": "no-store" });
  headers.append(
    "Set-Cookie",
    "mi_oauth=; Path=/api/account/google; HttpOnly; SameSite=Lax; Max-Age=0",
  );
  for (const c of cookies) headers.append("Set-Cookie", c);
  return new Response(null, { status: 303, headers });
}

export async function GET(request: Request): Promise<Response> {
  if (!flag("m2Accounts")) return notFound();
  const params = new URL(request.url).searchParams;
  const state = params.get("state") ?? "";
  const code = params.get("code") ?? "";
  const secret = accountsSecret();
  const store = await accountStore();
  const saved = (await cookies()).get("mi_oauth")?.value;
  if (
    !secret ||
    !store ||
    !code ||
    !saved ||
    saved !== state ||
    !readOauthState(state, secret)
  )
    return back("/account?error=google");
  const email = await googleEmail(code, `${SITE_URL}/api/account/google/callback`);
  if (!email) return back("/account?error=google");
  try {
    const { account, created } = await store.upsertUser(email);
    return back(
      created ? "/account?welcome=1" : "/account",
      sessionCookie(account.id, secret),
      noAdsCookie(account.plan),
    );
  } catch {
    return back("/account?error=unavailable");
  }
}
