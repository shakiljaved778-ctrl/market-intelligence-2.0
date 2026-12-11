import { accountStore } from "@/lib/account/store";
import { flag } from "@/lib/flags";
import { stripePlanEvent, verifyStripeSignature } from "@/lib/providers/stripe";

/**
 * Mizaan 2.0 §10.4: Stripe's webhook. A verified event sets the reader's plan
 * (bought, renewed, or ended → Free). Unverified requests are refused.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<Response> {
  if (!flag("m2Payments")) return new Response("Not found", { status: 404 });
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return new Response("Not configured", { status: 503 });
  const payload = await request.text();
  const header = request.headers.get("stripe-signature") ?? "";
  if (!verifyStripeSignature(payload, header, secret))
    return new Response("Bad signature", { status: 400 });
  let body: unknown;
  try {
    body = JSON.parse(payload);
  } catch {
    return new Response("Bad payload", { status: 400 });
  }
  const change = stripePlanEvent(body);
  if (!change) return Response.json({ received: true, applied: false });
  const store = await accountStore();
  if (!store) return new Response("Accounts unavailable", { status: 503 });
  // Stripe retries on any non-2xx, so a store error is reported as 500.
  try {
    if (!(await store.getUser(change.userId)))
      return Response.json({ received: true, applied: false });
    await store.setPlan(change.userId, {
      plan: change.plan,
      until: null,
      source: "stripe",
      ref: change.ref,
    });
  } catch {
    return new Response("Store error", { status: 500 });
  }
  return Response.json({ received: true, applied: true });
}
