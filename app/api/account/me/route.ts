import { json, requireAccount } from "@/lib/account/api";

/** Mizaan 2.0 §10.1: the signed-in reader's own account summary. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const s = await requireAccount();
  if ("error" in s) return s.error;
  const { id, email, plan, planUntil } = s.account;
  return json({ id, email, plan, planUntil });
}
