import { NextResponse } from "next/server";
import { checkCronAuth } from "@/lib/jobs/auth";
import { readWire } from "@/lib/news/read";
import {
  buildMorningIssue,
  FRESH_HOURS,
  ISSUE_SIZE,
  type IssueMarketRow,
} from "@/lib/newsletter-issue";
import { readIndexBoard } from "@/lib/market/board";
import { stampText } from "@/lib/market/provenance";
import { flag } from "@/lib/flags";
import { selectMix, withinHours } from "@/lib/news/mix";
import { sendIssue } from "@/lib/newsletter";
import { SITE_URL } from "@/lib/site";

// Authenticated with CRON_SECRET like every cron route (§3).
export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Daily "Mizaan Morning" send (newsletter.yml). `?preview=1` returns the issue
 * without sending it, so it can be checked first.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const auth = checkCronAuth(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.reason }, { status: 401 });
  }
  const now = Date.now();
  const wire = await readWire();
  // Global repositioning (Phase 3): the issue's stories follow the content mix;
  // the rest of the wire follows in rank order so the per-section cap can
  // still fill the issue.
  let ordered = wire;
  if (flag("globalV2")) {
    const picks = selectMix(
      withinHours(wire, FRESH_HOURS, now).filter((c) => c.section !== "eureka"),
      ISSUE_SIZE,
    ).picks;
    const chosen = new Set(picks.map((c) => c.slug));
    ordered = [...picks, ...wire.filter((c) => !chosen.has(c.slug))];
  }
  // v3 Phase 7B (distV3): a markets snapshot from the same stored values as
  // the site's index board, each with its source and time; ETF proxies keep
  // their "via" label. No stored value → no row; nothing stored → no table.
  const markets: IssueMarketRow[] = flag("distV3")
    ? (await readIndexBoard("USD")).map((c) => ({
        label: c.via ? `${c.label} (${c.via})` : c.label,
        value: c.value,
        changePct: c.changePct,
        stamp: stampText(c.stamp),
      }))
    : [];
  const issue = buildMorningIssue(ordered, now, SITE_URL, markets);
  const headers = { "Cache-Control": "no-store" };
  if (new URL(request.url).searchParams.get("preview") === "1") {
    return NextResponse.json({ ok: true, preview: issue }, { headers });
  }
  if (!issue) {
    return NextResponse.json(
      { ok: true, sent: false, reason: "no_issue" },
      { headers },
    );
  }
  const result = await sendIssue(issue);
  console.log(`[newsletter] ${JSON.stringify({ name: issue.name, ...result })}`);
  return NextResponse.json(
    { ok: result.sent || result.reason !== "error", ...result, name: issue.name },
    { headers, status: result.sent || result.reason !== "error" ? 200 : 502 },
  );
}

export const POST = GET;
