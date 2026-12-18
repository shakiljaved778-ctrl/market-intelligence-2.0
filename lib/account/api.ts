import { createHash } from "node:crypto";
import { cacheGet, cachePut } from "@/lib/cache/swr";
import { flag } from "@/lib/flags";
import { currentAccount } from "./session";

/** Shared helpers for /api/account/* (Mizaan 2.0 §10.1). */

export function notFound(): Response {
  return new Response("Not found", { status: 404 });
}

export function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** The signed-in account, or a 404 (flag off) / 401 (signed out) response. */
export async function requireAccount() {
  if (!flag("m2Accounts")) return { error: notFound() } as const;
  const s = await currentAccount();
  if (!s) return { error: json({ error: "Sign in first." }, 401) } as const;
  return s;
}

/**
 * Same-origin check for state-changing requests: a browser always sends
 * Origin on a cross-site POST, so a mismatch is refused (CSRF guard on top
 * of the SameSite=Lax cookie).
 */
export function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

/** A KV counter keyed by a salted hash; true once `max` is exceeded. */
export async function overLimit(
  scope: string,
  value: string,
  max: number,
  ttlSeconds: number,
): Promise<boolean> {
  const salt =
    process.env.ACCOUNTS_SECRET ?? process.env.CRON_SECRET ?? "mizaan-accounts";
  const key = `account:rl:${scope}:${createHash("sha256").update(`${salt}|${value}`).digest("hex").slice(0, 32)}`;
  const used = (await cacheGet<number>(key)) ?? 0;
  if (used >= max) return true;
  await cachePut(key, ttlSeconds, used + 1);
  return false;
}

export function clientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}
