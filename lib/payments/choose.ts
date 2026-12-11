import { PLANS, type PlanId } from "@/content/plans";
import { QAR_PER_USD } from "@/lib/currency/peg";

/**
 * Mizaan 2.0 §10.4: which payment provider takes a checkout. PURE.
 * MyFatoorah for a reader paying in QAR (GCC cards); Stripe otherwise; each
 * only when the owner has approved and configured it. Null = no checkout.
 */
export type ProviderId = "myfatoorah" | "stripe";

export function chooseProvider(
  currency: "USD" | "QAR",
  configured: { myfatoorah: boolean; stripe: boolean },
): ProviderId | null {
  if (currency === "QAR" && configured.myfatoorah) return "myfatoorah";
  if (configured.stripe) return "stripe";
  if (configured.myfatoorah) return "myfatoorah";
  return null;
}

/** A plan that can be bought: paid, with a price the owner has set. */
export function buyablePlan(id: string): { id: PlanId; priceUsd: number } | null {
  if (id !== "pro" && id !== "proplus") return null;
  const plan = PLANS.find((p) => p.id === id);
  const price = plan?.priceUsdMonthly;
  return typeof price === "number" && price > 0 ? { id, priceUsd: price } : null;
}

/** The invoice amount in the reader's currency (QAR at the 3.64 peg). PURE. */
export function invoiceAmount(priceUsd: number, currency: "USD" | "QAR"): number {
  const v = currency === "QAR" ? priceUsd * QAR_PER_USD : priceUsd;
  return Math.round(v * 100) / 100;
}

/** One month from `now`, for a one-off (MyFatoorah) payment. */
export function monthFrom(now: Date): Date {
  const d = new Date(now);
  d.setUTCMonth(d.getUTCMonth() + 1);
  return d;
}
