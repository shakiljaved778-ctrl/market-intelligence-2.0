import Link from "next/link";
import type { Feature } from "@/content/plans";
import { ANONYMOUS, can, type Viewer } from "@/lib/monetise/entitlements";
import { TrackOnView } from "@/components/monetise/TrackOnView";

/**
 * The paywall (master prompt §10.3): its children for a plan that includes
 * the feature, otherwise a short note pointing to /pricing. Records a
 * `paywall_view` (first-party, with consent).
 */
export function Paywall({
  feature,
  label,
  viewer = ANONYMOUS,
  children,
}: {
  feature: Feature;
  /** What the reader would get, e.g. "CSV export". */
  label: string;
  viewer?: Viewer;
  children: React.ReactNode;
}) {
  if (can(viewer, feature)) return <>{children}</>;
  return (
    <p className="border-hairline bg-surface text-ink-2 rounded-[6px] border px-3 py-2 text-[12px]">
      <TrackOnView event="paywall_view" props={{ feature }} />
      {label} is part of Mizaan Pro.{" "}
      <Link href="/pricing" className="text-brand underline underline-offset-2">
        See plans
      </Link>
    </p>
  );
}
