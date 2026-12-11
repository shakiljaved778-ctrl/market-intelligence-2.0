import { z } from "zod";

/**
 * Mizaan 2.0 §10.1: "Sign in with Google" (OpenID Connect, authorization-code
 * flow). Inert until GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are set — a
 * free Google OAuth client the owner creates. The ID token is taken from
 * Google's token endpoint over TLS, server to server, so its claims are
 * trusted without a separate signature check (Google's documented rule for
 * this flow).
 */
const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

export function isGoogleConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function googleAuthUrl(redirectUri: string, state: string): string | null {
  const id = process.env.GOOGLE_CLIENT_ID;
  if (!id) return null;
  const q = new URLSearchParams({
    client_id: id,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email",
    state,
    prompt: "select_account",
  });
  return `${AUTH_URL}?${q.toString()}`;
}

const TokenSchema = z.object({ id_token: z.string() });
const ClaimsSchema = z.object({
  iss: z.enum(["https://accounts.google.com", "accounts.google.com"]),
  aud: z.string(),
  email: z.string(),
  email_verified: z.boolean(),
  exp: z.number(),
});

/** The verified email for an authorization code, or null. */
export async function googleEmail(
  code: string,
  redirectUri: string,
): Promise<string | null> {
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!id || !secret) return null;
  try {
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: id,
        client_secret: secret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    const token = TokenSchema.safeParse(await res.json());
    if (!token.success) return null;
    const part = token.data.id_token.split(".")[1];
    if (!part) return null;
    const claims = ClaimsSchema.safeParse(
      JSON.parse(Buffer.from(part, "base64url").toString()),
    );
    if (!claims.success) return null;
    const c = claims.data;
    if (c.aud !== id || !c.email_verified || c.exp * 1000 < Date.now()) return null;
    return c.email.toLowerCase();
  } catch {
    return null;
  }
}
