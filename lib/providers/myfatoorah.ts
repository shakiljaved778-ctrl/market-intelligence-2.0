import { z } from "zod";
import type { PlanId } from "@/content/plans";

/**
 * Mizaan 2.0 §10.4: MyFatoorah, for QAR and GCC cards. REST only. A payment
 * buys one month of the plan (an invoice; no automatic renewal). Inert until
 * the owner approves MyFatoorah and sets:
 *   MYFATOORAH_API_KEY    server-only token from the MyFatoorah portal
 *   MYFATOORAH_BASE_URL   the API host for the account's country (e.g. the
 *                         Qatar host); defaults to MyFatoorah's test host
 * No key is in the code; nothing is charged without it.
 */
const TEST_BASE = "https://apitest.myfatoorah.com";

function base(): string {
  return (process.env.MYFATOORAH_BASE_URL || TEST_BASE).replace(/\/+$/, "");
}

export function isMyFatoorahConfigured(): boolean {
  return Boolean(process.env.MYFATOORAH_API_KEY);
}

async function call(path: string, body: unknown): Promise<unknown> {
  const key = process.env.MYFATOORAH_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch(`${base()}${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/** The reference carried through the payment: "<userId>:<plan>". PURE. */
export function myFatoorahRef(userId: number, plan: PlanId): string {
  return `${userId}:${plan}`;
}

export function readMyFatoorahRef(
  ref: string,
): { userId: number; plan: PlanId } | null {
  const [id, plan] = ref.split(":");
  const userId = Number(id);
  if (!Number.isInteger(userId) || userId <= 0) return null;
  if (plan !== "pro" && plan !== "proplus") return null;
  return { userId, plan };
}

/** An invoice URL for one month of `plan`, or null. */
export async function myFatoorahCheckout(input: {
  userId: number;
  email: string;
  plan: PlanId;
  amount: number;
  currency: "QAR" | "USD";
  callbackUrl: string;
  errorUrl: string;
}): Promise<string | null> {
  const data = await call("/v2/SendPayment", {
    InvoiceValue: input.amount,
    CustomerName: input.email,
    CustomerEmail: input.email,
    NotificationOption: "LNK",
    DisplayCurrencyIso: input.currency,
    CallBackUrl: input.callbackUrl,
    ErrorUrl: input.errorUrl,
    CustomerReference: String(input.userId),
    UserDefinedField: myFatoorahRef(input.userId, input.plan),
    Language: "en",
  });
  const parsed = z
    .object({
      IsSuccess: z.literal(true),
      Data: z.object({ InvoiceURL: z.string().url() }),
    })
    .safeParse(data);
  return parsed.success ? parsed.data.Data.InvoiceURL : null;
}

/**
 * The paid plan for a payment id, asked of MyFatoorah itself (the callback
 * URL's query string is never trusted on its own). Null unless paid.
 */
export async function myFatoorahPaid(
  paymentId: string,
): Promise<{ userId: number; plan: PlanId; ref: string } | null> {
  const data = await call("/v2/GetPaymentStatus", {
    Key: paymentId,
    KeyType: "PaymentId",
  });
  const parsed = z
    .object({
      IsSuccess: z.literal(true),
      Data: z.object({
        InvoiceId: z.union([z.number(), z.string()]),
        InvoiceStatus: z.string(),
        UserDefinedField: z.string().nullable(),
      }),
    })
    .safeParse(data);
  if (!parsed.success || parsed.data.Data.InvoiceStatus !== "Paid") return null;
  const ref = readMyFatoorahRef(parsed.data.Data.UserDefinedField ?? "");
  return ref ? { ...ref, ref: String(parsed.data.Data.InvoiceId) } : null;
}
