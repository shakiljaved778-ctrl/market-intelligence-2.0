import { clearSessionCookie } from "@/lib/account/session";
import { notFound, sameOrigin } from "@/lib/account/api";
import { flag } from "@/lib/flags";

/** Mizaan 2.0 §10.1: sign out (clears the session cookie). */
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  if (!flag("m2Accounts")) return notFound();
  if (!sameOrigin(request)) return new Response("Bad origin", { status: 403 });
  return new Response(null, {
    status: 303,
    headers: { Location: "/account", "Set-Cookie": clearSessionCookie() },
  });
}
