import { NextResponse } from "next/server";
import { checkCronAuth } from "@/lib/jobs/auth";
import { runHealthAlert } from "@/lib/health-alert";
import { flag } from "@/lib/flags";

// Authenticated with CRON_SECRET like every cron route (§3).
export const dynamic = "force-dynamic";

/** Stale-data alert check (lib/health-alert.ts). Called by the quotes workflow. */
export async function GET(request: Request): Promise<NextResponse> {
  const auth = checkCronAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.reason }, { status: 401 });
  }
  const result = await runHealthAlert();
  // Mizaan 2.0 WS8: any scheduled job later than twice its schedule.
  const feeds = flag("m2Ws8")
    ? await (await import("@/lib/monitor/feed-alert")).runFeedAlert()
    : undefined;
  return NextResponse.json(
    {
      ok: true,
      ...result,
      ...(feeds
        ? {
            feeds: {
              checked: feeds.checked,
              late: feeds.late.map((j) => j.job),
              sent: feeds.sent,
              delivered: feeds.delivered,
            },
          }
        : {}),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export const POST = GET;
