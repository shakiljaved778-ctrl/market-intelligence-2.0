import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { PlanId } from "@/content/plans";

/**
 * Mizaan 2.0 §10.4: Stripe Checkout (subscriptions), REST only, no SDK.
 * Inert until the owner approves Stripe and sets:
 *   STRIPE_SECRET_KEY        server-only API key
 *   STRIPE_WEBHOOK_SECRET    the webhook endpoint's signing secret (whsec_…)
 *   STRIPE_PRICE_PRO, STRIPE_PRICE_PROPLUS   the Stripe price id of each plan
 * No key is in the code; nothing is charged without them.
 */
const API = "https://api.stripe.com/v1";
/** A webhook older than this is refused (Stripe's own default tolerance). */
export const STRIPE_TOLERANCE_S = 300;

export function stripePriceId(plan: PlanId): string | null {
  if (plan === "pro") return process.env.STRIPE_PRICE_PRO || null;
  if (plan === "proplus") return process.env.STRIPE_PRICE_PROPLUS || null;
  return null;
}

export function isStripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET);
}

/** A Checkout Session URL for a monthly subscription, or null. */
export async function stripeCheckout(input: {
  userId: number;
  email: string;
  plan: PlanId;
  successUrl: string;
  cancelUrl: string;
}): Promise<string | null> {
  const key = process.env.STRIPE_SECRET_KEY;
  const price = stripePriceId(input.plan);
  if (!key || !price) return null;
  const form = new URLSearchParams({
    mode: "subscription",
    "line_items[0][price]": price,
    "line_items[0][quantity]": "1",
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    client_reference_id: String(input.userId),
    customer_email: input.email,
    "metadata[user_id]": String(input.userId),
    "metadata[plan]": input.plan,
    "subscription_data[metadata][user_id]": String(input.userId),
    "subscription_data[metadata][plan]": input.plan,
  });
  try {
    const res = await fetch(`${API}/checkout/sessions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    const body = z.object({ url: z.string().url() }).safeParse(await res.json());
    return body.success ? body.data.url : null;
  } catch {
    return null;
  }
}

/**
 * Verify a `Stripe-Signature` header (t=…,v1=…) over the raw body. PURE.
 * https://docs.stripe.com/webhooks#verify-manually
 */
export function verifyStripeSignature(
  payload: string,
  header: string,
  secret: string,
  nowS = Math.floor(Date.now() / 1000),
): boolean {
  const parts = header.split(",").map((p) => p.trim().split("="));
  const t = Number(parts.find(([k]) => k === "t")?.[1]);
  const sigs = parts.filter(([k]) => k === "v1").map(([, v]) => v ?? "");
  if (!Number.isFinite(t) || sigs.length === 0) return false;
  if (Math.abs(nowS - t) > STRIPE_TOLERANCE_S) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex");
  const b = Buffer.from(expected);
  return sigs.some((s) => {
    const a = Buffer.from(s);
    return a.length === b.length && timingSafeEqual(a, b);
  });
}

/** Sign a payload the way Stripe does — for tests and local checks only. */
export function signStripePayload(payload: string, secret: string, t: number): string {
  const v1 = createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex");
  return `t=${t},v1=${v1}`;
}

export interface StripePlanEvent {
  userId: number;
  plan: PlanId;
  ref: string | null;
}

const Meta = z.object({ user_id: z.string(), plan: z.enum(["pro", "proplus"]) });
const Event = z.object({
  type: z.string(),
  data: z.object({
    object: z.object({
      id: z.string(),
      status: z.string().optional(),
      subscription: z.string().nullable().optional(),
      metadata: z.record(z.string(), z.string()).optional(),
    }),
  }),
});

/**
 * What a verified Stripe event means for a plan. PURE.
 * - checkout.session.completed → the plan bought;
 * - customer.subscription.updated with an active status → the plan;
 * - customer.subscription.deleted, or updated to unpaid/canceled → Free.
 * Anything else → null (ignored).
 */
export function stripePlanEvent(body: unknown): StripePlanEvent | null {
  const ev = Event.safeParse(body);
  if (!ev.success) return null;
  const o = ev.data.data.object;
  const meta = Meta.safeParse(o.metadata ?? {});
  if (!meta.success) return null;
  const userId = Number(meta.data.user_id);
  if (!Number.isInteger(userId) || userId <= 0) return null;
  const type = ev.data.type;
  if (type === "checkout.session.completed")
    return { userId, plan: meta.data.plan, ref: o.subscription ?? o.id };
  if (type === "customer.subscription.deleted")
    return { userId, plan: "free", ref: o.id };
  if (type === "customer.subscription.updated") {
    if (o.status === "active" || o.status === "trialing")
      return { userId, plan: meta.data.plan, ref: o.id };
    if (
      o.status === "canceled" ||
      o.status === "unpaid" ||
      o.status === "incomplete_expired"
    )
      return { userId, plan: "free", ref: o.id };
  }
  return null;
}
