import { notFound } from "@/lib/account/api";
import { accountsSecret, oauthState } from "@/lib/account/tokens";
import { flag } from "@/lib/flags";
import { googleAuthUrl } from "@/lib/providers/google-oauth";
import { SITE_URL } from "@/lib/site";

/** Mizaan 2.0 §10.1: start "Sign in with Google" (only when configured). */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(): Response {
  if (!flag("m2Accounts")) return notFound();
  const secret = accountsSecret();
  const state = secret ? oauthState(secret) : null;
  const url = state
    ? googleAuthUrl(`${SITE_URL}/api/account/google/callback`, state)
    : null;
  if (!url || !state)
    return new Response(null, {
      status: 303,
      headers: { Location: "/account?error=google" },
    });
  const headers = new Headers({ Location: url });
  headers.append(
    "Set-Cookie",
    `mi_oauth=${state}; Path=/api/account/google; HttpOnly; SameSite=Lax; Max-Age=600`,
  );
  return new Response(null, { status: 303, headers });
}
