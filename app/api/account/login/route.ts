import { z } from "zod";
import { isValidEmail } from "@/lib/newsletter";
import { clientIp, json, notFound, overLimit, sameOrigin } from "@/lib/account/api";
import { accountStore } from "@/lib/account/store";
import { accountsSecret, loginToken } from "@/lib/account/tokens";
import { flag } from "@/lib/flags";
import { sendEmail } from "@/lib/providers/email";
import { SITE_URL } from "@/lib/site";

/**
 * Mizaan 2.0 §10.1: email a sign-in link. The reply is the same whether or
 * not an account exists for the address, so it cannot be used to test which
 * addresses have accounts.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({ email: z.string().trim().max(254) });

export async function POST(request: Request): Promise<Response> {
  if (!flag("m2Accounts")) return notFound();
  if (!sameOrigin(request)) return json({ error: "Bad origin." }, 403);
  const parsed = Body.safeParse(await request.json().catch(() => null));
  const email = parsed.success ? parsed.data.email.toLowerCase() : "";
  if (!isValidEmail(email)) return json({ error: "Enter a valid email address." }, 400);
  const secret = accountsSecret();
  if (!secret || !(await accountStore()))
    return json({ error: "Sign-in is not available yet." }, 503);
  if (
    (await overLimit("login-ip", clientIp(request), 10, 3600)) ||
    (await overLimit("login-email", email, 5, 3600))
  )
    return json({ error: "Too many sign-in emails. Try again in an hour." }, 429);
  const link = `${SITE_URL}/api/account/verify?token=${encodeURIComponent(loginToken(email, secret))}`;
  const outcome = await sendEmail({
    to: email,
    subject: "Your Mizaan sign-in link",
    text: `Sign in to Mizaan: ${link}\n\nThe link works once, for 15 minutes. If you did not ask for it, ignore this email.`,
    html: `<p>Sign in to Mizaan:</p><p><a href="${link}">Sign in</a></p><p>The link works once, for 15 minutes. If you did not ask for it, ignore this email.</p>`,
  });
  if (outcome === "unavailable")
    return json({ error: "Sign-in is not available yet." }, 503);
  if (outcome === "failed")
    return json({ error: "The email could not be sent. Try again." }, 502);
  return json({ ok: true });
}
