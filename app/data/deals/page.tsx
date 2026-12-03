import { notFound, permanentRedirect } from "next/navigation";
import { flag } from "@/lib/flags";

/**
 * v3 Phase 2: /data/deals is the existing Deals hub (/deals), which already
 * lists every deal as a table — date, story, value as stated, region and
 * sources. One page, one URL.
 */
export default function DataDealsPage() {
  if (!flag("dataV3") || !flag("deals")) notFound();
  permanentRedirect("/deals");
}
