import { createHash } from "node:crypto";
import { z } from "zod";
import { cacheGet, cachePut } from "@/lib/cache/swr";
import { flag } from "@/lib/flags";
import {
  ASK_FREE_PER_DAY,
  ASK_MAX_CHARS,
  ASK_PRO_PER_DAY,
  isAdviceQuestion,
  retrieve,
} from "@/lib/ask/ask";
import { currentAccount } from "@/lib/account/session";
import { can } from "@/lib/monetise/entitlements";
import { readWire } from "@/lib/news/read";

/**
 * Ask Mizaan (Mizaan 2.0 §8.4), behind NEXT_PUBLIC_FLAG_M2_ASK. No model is
 * called: a question is answered with the Mizaan stories that match it, each
 * cited; a request for personal investment advice is refused; each visitor
 * gets ASK_FREE_PER_DAY questions a day (counted in KV by a salted hash of
 * the address — the address itself is never stored).
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Body = z.object({
  q: z.string().trim().min(3).max(ASK_MAX_CHARS),
  ticker: z
    .string()
    .regex(/^[A-Z0-9.\-]{1,12}$/)
    .optional(),
  slug: z
    .string()
    .regex(/^[a-z0-9-]{1,200}$/)
    .optional(),
});

function visitorKey(request: Request): string {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown";
  const day = new Date().toISOString().slice(0, 10);
  const salt = process.env.CRON_SECRET ?? "mizaan-ask";
  return `ask:v1:${day}:${createHash("sha256").update(`${salt}|${ip}`).digest("hex").slice(0, 32)}`;
}

export async function POST(request: Request): Promise<Response> {
  if (!flag("m2Ask")) return new Response("Not found", { status: 404 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { kind: "error", message: `Ask a question of 3 to ${ASK_MAX_CHARS} characters.` },
      { status: 400 },
    );
  const { q, ticker, slug } = parsed.data;
  if (isAdviceQuestion(q))
    return Response.json({
      kind: "refused",
      message:
        "Mizaan does not give personal investment advice or price forecasts. Ask what happened, why it matters or how markets reacted.",
    });
  // Signed in (m2Accounts): counted per account, with the plan's allowance.
  const session = await currentAccount();
  const limit =
    session && can({ plan: session.account.plan }, "ask.pro")
      ? ASK_PRO_PER_DAY
      : ASK_FREE_PER_DAY;
  const key = session
    ? `ask:v1:${new Date().toISOString().slice(0, 10)}:u${session.account.id}`
    : visitorKey(request);
  const used = (await cacheGet<number>(key)) ?? 0;
  if (used >= limit)
    return Response.json(
      {
        kind: "limit",
        message: `You have used today's ${limit} questions.`,
      },
      { status: 429 },
    );
  await cachePut(key, 26 * 3600, used + 1);
  const stories = retrieve(q, await readWire(), { ticker, slug }).map((s) => ({
    slug: s.slug,
    title: s.title,
    eventTime: s.eventTime,
    sourceCount: s.sourceCount,
  }));
  return Response.json({
    kind: "stories",
    message:
      stories.length > 0
        ? "Mizaan's coverage that answers this:"
        : "No Mizaan story covers this yet.",
    stories,
    remaining: limit - used - 1,
  });
}
