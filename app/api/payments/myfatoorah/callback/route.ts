import { accountStore } from "@/lib/account/store";
import { cacheGet, cachePut } from "@/lib/cache/swr";
import { flag } from "@/lib/flags";
import { monthFrom } from "@/lib/payments/choose";
import { myFatoorahPaid } from "@/lib/providers/myfatoorah";

/**
 * Mizaan 2.0 §10.4: MyFatoorah sends the reader back here with a payment id.
 * The payment is confirmed by asking MyFatoorah, never from the query string;
 * a paid invoice gives one month of the plan.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function go(path: string): Response {
  return new Response(null, {
    status: 303,
    headers: { Location: path, "Cache-Control": "no-store" },
  });
}

export async function GET(request: Request): Promise<Response> {
  if (!flag("m2Payments")) return new Response("Not found", { status: 404 });
  const paymentId = new URL(request.url).searchParams.get("paymentId") ?? "";
  if (!/^[A-Za-z0-9-]{1,64}$/.test(paymentId)) return go("/pricing?payment=failed");
  const paid = await myFatoorahPaid(paymentId);
  const store = await accountStore();
  if (!paid || !store) return go("/pricing?payment=failed");
  // One invoice buys one month: a repeated callback does not extend it.
  const seen = `payments:mf:${paid.ref}`;
  if (await cacheGet<number>(seen)) return go("/account?upgraded=1");
  try {
    if (!(await store.getUser(paid.userId))) return go("/pricing?payment=failed");
    await store.setPlan(paid.userId, {
      plan: paid.plan,
      until: monthFrom(new Date()),
      source: "myfatoorah",
      ref: paid.ref,
    });
    await cachePut(seen, 400 * 24 * 3600, 1);
  } catch {
    return go("/pricing?payment=failed");
  }
  return go("/account?upgraded=1");
}
