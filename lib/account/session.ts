import { cookies } from "next/headers";
import { flag } from "@/lib/flags";
import type { PlanId } from "@/content/plans";
import { ANONYMOUS, can, type Viewer } from "@/lib/monetise/entitlements";
import { accountStore } from "./store";
import {
  NOADS_COOKIE,
  SESSION_COOKIE,
  SESSION_TTL_MS,
  accountsSecret,
  readSession,
  sessionValue,
} from "./tokens";
import type { Account, AccountStore } from "./types";

/**
 * Mizaan 2.0 §10.1: the signed-in account for this request, read from the
 * signed session cookie. Null when signed out, when accounts are off or
 * unavailable.
 */
export async function currentAccount(): Promise<{
  account: Account;
  store: AccountStore;
} | null> {
  if (!flag("m2Accounts")) return null;
  const secret = accountsSecret();
  if (!secret) return null;
  const value = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!value) return null;
  const id = readSession(value, secret);
  if (!id) return null;
  const store = await accountStore();
  if (!store) return null;
  try {
    const account = await store.getUser(id);
    return account ? { account, store } : null;
  } catch {
    return null;
  }
}

/** The entitlement viewer for this request (§10.3). */
export async function currentViewer(): Promise<Viewer> {
  const s = await currentAccount();
  return s ? { plan: s.account.plan } : ANONYMOUS;
}

/** Set-Cookie header value that signs `userId` in. */
export function sessionCookie(userId: number, secret: string): string {
  const secure = process.env.NODE_ENV === "production" && process.env.DEMO_MODE !== "1";
  return [
    `${SESSION_COOKIE}=${sessionValue(userId, secret)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
    secure ? "Secure" : "",
  ]
    .filter(Boolean)
    .join("; ");
}

export function clearSessionCookie(): string {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

/** Set-Cookie for the no-ads hint (§10.5): set for a plan without ads, else cleared. */
export function noAdsCookie(plan: PlanId): string {
  return can({ plan }, "ads.hidden")
    ? `${NOADS_COOKIE}=1; Path=/; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`
    : `${NOADS_COOKIE}=; Path=/; SameSite=Lax; Max-Age=0`;
}
