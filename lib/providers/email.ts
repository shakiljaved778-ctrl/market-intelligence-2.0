/**
 * Mizaan 2.0 §10: transactional email (sign-in links, alerts) through the
 * Resend REST API, which the newsletter already uses. Env-gated: without
 * RESEND_API_KEY nothing is sent. In the demo build (DEMO_MODE=1, no key) a
 * message is kept in a memory outbox instead, so tests can read it; the demo
 * outbox is never reachable in production.
 *
 * Env: RESEND_API_KEY, ACCOUNTS_FROM (falls back to NEWSLETTER_FROM).
 */
export interface Email {
  to: string;
  subject: string;
  text: string;
  html?: string;
  /** Overrides ACCOUNTS_FROM / NEWSLETTER_FROM (e.g. operator alerts). */
  from?: string;
}

export type SendOutcome = "sent" | "outbox" | "unavailable" | "failed";

const outbox: Email[] = [];
const OUTBOX_MAX = 50;

function from(): string | null {
  return process.env.ACCOUNTS_FROM ?? process.env.NEWSLETTER_FROM ?? null;
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && from());
}

export async function sendEmail(email: Email): Promise<SendOutcome> {
  const key = process.env.RESEND_API_KEY;
  const sender = email.from ?? from();
  if (!key || !sender) {
    if (process.env.DEMO_MODE === "1") {
      outbox.push(email);
      if (outbox.length > OUTBOX_MAX) outbox.shift();
      return "outbox";
    }
    return "unavailable";
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ...email, from: sender }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    return res.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}

/** Demo build only: the messages "sent" to `to`, oldest first. */
export function demoOutbox(to: string): Email[] {
  if (process.env.DEMO_MODE !== "1") return [];
  return outbox.filter((m) => m.to === to.toLowerCase());
}
