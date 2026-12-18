import { z } from "zod";
import { json, requireAccount, sameOrigin } from "@/lib/account/api";
import { getDisplayCurrency } from "@/lib/currency/server";
import { flag } from "@/lib/flags";
import { buyablePlan, chooseProvider, invoiceAmount } from "@/lib/payments/choose";
import { isMyFatoorahConfigured, myFatoorahCheckout } from "@/lib/providers/myfatoorah";
import { isStripeConfigured, stripeCheckout } from "@/lib/providers/stripe";
import { SITE_URL } from "@/lib/site";

/**
 * Mizaan 2.0 §10.4: start a checkout for the signed-in reader. Returns the
 * provider's payment page URL. The plan is set only by the provider's own
 * confirmation (webhook / verified callback), never by this route.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({ plan: z.string() });

export async function POST(request: Request): Promise<Response> {
  if (!flag("m2Payments")) return new Response("Not found", { status: 404 });
  const s = await requireAccount();
  if ("error" in s) return s.error;
  if (!sameOrigin(request)) return json({ error: "Bad origin." }, 403);
  const parsed = Body.safeParse(await request.json().catch(() => null));
  const plan = parsed.success ? buyablePlan(parsed.data.plan) : null;
  if (!plan) return json({ error: "This plan cannot be bought yet." }, 400);
  const currency = await getDisplayCurrency();
  const provider = chooseProvider(currency, {
    myfatoorah: isMyFatoorahConfigured(),
    stripe: isStripeConfigured(),
  });
  if (!provider) return json({ error: "Subscriptions open soon." }, 503);
  const { id: userId, email } = s.account;
  const url =
    provider === "stripe"
      ? await stripeCheckout({
          userId,
          email,
          plan: plan.id,
          successUrl: `${SITE_URL}/account?upgraded=1`,
          cancelUrl: `${SITE_URL}/pricing`,
        })
      : await myFatoorahCheckout({
          userId,
          email,
          plan: plan.id,
          amount: invoiceAmount(plan.priceUsd, currency),
          currency,
          callbackUrl: `${SITE_URL}/api/payments/myfatoorah/callback`,
          errorUrl: `${SITE_URL}/pricing?payment=failed`,
        });
  if (!url)
    return json({ error: "The payment page could not be opened. Try again." }, 502);
  return json({ url, provider });
}
