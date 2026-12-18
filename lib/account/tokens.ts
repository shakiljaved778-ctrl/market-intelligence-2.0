import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Mizaan 2.0 §10.1: sign-in link tokens and the session cookie. Both are
 * HMAC-signed with ACCOUNTS_SECRET (or CRON_SECRET); with neither set,
 * accounts are unavailable — there is no built-in fallback secret, so a
 * forged session is never possible on a misconfigured deployment.
 */

export const SESSION_COOKIE = "mi_session";
/**
 * A hint, readable by the page, that the signed-in plan has no advertising
 * (§10.5). It only hides ad slots, so a forged value costs nothing.
 */
export const NOADS_COOKIE = "mi_noads";
/** A sign-in link works for 15 minutes, once. */
export const LOGIN_TTL_MS = 15 * 60 * 1000;
/** A session lasts 30 days. */
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function accountsSecret(): string | null {
  const s = process.env.ACCOUNTS_SECRET ?? process.env.CRON_SECRET;
  if (s && s.length >= 16) return s;
  // Local development and the demo build only.
  if (process.env.DEMO_MODE === "1") return "mizaan-demo-accounts-secret";
  return null;
}

function sign(payload: string, secret: string): string {
  const enc = Buffer.from(payload).toString("base64url");
  const sig = createHmac("sha256", secret).update(enc).digest("base64url");
  return `${enc}.${sig}`;
}

function open(token: string, secret: string): string | null {
  const [enc, sig, extra] = token.split(".");
  if (!enc || !sig || extra !== undefined) return null;
  const expected = createHmac("sha256", secret).update(enc).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return Buffer.from(enc, "base64url").toString();
}

/** A sign-in link token for `email`, issued at `now`. */
export function loginToken(email: string, secret: string, now = Date.now()): string {
  return sign(`login|${email.toLowerCase()}|${now}`, secret);
}

/** The email a sign-in token is for, or null if forged, malformed or expired. */
export function readLoginToken(
  token: string,
  secret: string,
  now = Date.now(),
): string | null {
  const payload = open(token, secret);
  if (!payload) return null;
  const [kind, email, ts] = payload.split("|");
  if (kind !== "login" || !email || !ts) return null;
  const age = now - Number(ts);
  if (!Number.isFinite(age) || age < 0 || age > LOGIN_TTL_MS) return null;
  return email;
}

/** A short, stable id for a token, so a used link can be refused. */
export function tokenId(token: string): string {
  return createHash("sha256").update(token).digest("base64url").slice(0, 32);
}

/** The session cookie value for a signed-in user. */
export function sessionValue(userId: number, secret: string, now = Date.now()): string {
  return sign(`session|${userId}|${now + SESSION_TTL_MS}`, secret);
}

/** The user id in a session cookie, or null if forged or expired. */
export function readSession(
  value: string,
  secret: string,
  now = Date.now(),
): number | null {
  const payload = open(value, secret);
  if (!payload) return null;
  const [kind, id, exp] = payload.split("|");
  if (kind !== "session") return null;
  const userId = Number(id);
  if (!Number.isInteger(userId) || userId <= 0 || !(Number(exp) > now)) return null;
  return userId;
}

/** A random-looking state value for the Google sign-in round trip. */
export function oauthState(secret: string, now = Date.now()): string {
  return sign(`oauth|${now}|${randomBytes(12).toString("base64url")}`, secret);
}

export function readOauthState(
  state: string,
  secret: string,
  now = Date.now(),
): boolean {
  const payload = open(state, secret);
  if (!payload) return false;
  const [kind, ts] = payload.split("|");
  return kind === "oauth" && now - Number(ts) < 10 * 60 * 1000;
}
