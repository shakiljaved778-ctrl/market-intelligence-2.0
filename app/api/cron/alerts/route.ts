import { alertsTask } from "@/lib/jobs/alerts";
import { handleCronRoute } from "@/lib/jobs/route";

// Mizaan 2.0 §10.2: email alerts. Authenticated with CRON_SECRET (§3).
export const dynamic = "force-dynamic";

export function GET(request: Request): Promise<Response> {
  return handleCronRoute(request, "alerts", alertsTask);
}

export const POST = GET;
export const maxDuration = 60;
