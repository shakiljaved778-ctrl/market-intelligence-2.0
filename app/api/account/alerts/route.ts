import { json, requireAccount, sameOrigin } from "@/lib/account/api";
import { checkAlert } from "@/lib/account/limits";

/** Mizaan 2.0 §10.2: the signed-in reader's email alerts. */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const s = await requireAccount();
  if ("error" in s) return s.error;
  return json({ alerts: await s.store.alerts(s.account.id) });
}

export async function POST(request: Request): Promise<Response> {
  const s = await requireAccount();
  if ("error" in s) return s.error;
  if (!sameOrigin(request)) return json({ error: "Bad origin." }, 403);
  const current = await s.store.alerts(s.account.id);
  const check = checkAlert(
    { plan: s.account.plan },
    current,
    await request.json().catch(() => null),
  );
  if (!check.ok) return json({ error: check.reason }, 400);
  const alert = await s.store.addAlert({ userId: s.account.id, ...check.alert });
  return json({ alert }, 201);
}

export async function DELETE(request: Request): Promise<Response> {
  const s = await requireAccount();
  if ("error" in s) return s.error;
  if (!sameOrigin(request)) return json({ error: "Bad origin." }, 403);
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!Number.isInteger(id) || id <= 0) return json({ error: "Bad request." }, 400);
  const ok = await s.store.removeAlert(s.account.id, id);
  return ok ? json({ ok: true }) : json({ error: "Not found." }, 404);
}
