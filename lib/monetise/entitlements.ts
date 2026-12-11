import { PLANS, type Feature, type PlanId } from "@/content/plans";

/**
 * Entitlements (master prompt §10.3): the ONE place that decides what a
 * reader may use. Until accounts exist (WS7 part 2) every reader is on the
 * free plan. PURE.
 */
export interface Viewer {
  plan: PlanId;
}

export const ANONYMOUS: Viewer = { plan: "free" };

export function can(viewer: Viewer | null, feature: Feature): boolean {
  const plan = PLANS.find((p) => p.id === (viewer ?? ANONYMOUS).plan);
  return Boolean(plan?.features.includes(feature));
}
