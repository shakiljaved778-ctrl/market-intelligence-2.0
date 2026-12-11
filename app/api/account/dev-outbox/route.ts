import { flag } from "@/lib/flags";
import { isDemoMode } from "@/lib/demo/mode";
import { demoOutbox } from "@/lib/providers/email";

/**
 * Demo build only (DEMO_MODE=1): the emails the app would have sent to an
 * address, so the end-to-end test can follow a sign-in link and read an
 * alert. 404 everywhere else, always in production.
 */
export const dynamic = "force-dynamic";

export function GET(request: Request): Response {
  if (!flag("m2Accounts") || !isDemoMode())
    return new Response("Not found", { status: 404 });
  const to = new URL(request.url).searchParams.get("to") ?? "";
  return Response.json({ messages: demoOutbox(to) });
}
