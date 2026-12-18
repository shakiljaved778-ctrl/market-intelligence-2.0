import { createHmac } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

/**
 * Mizaan 2.0 §10.4–10.5: the plan follows the payment provider's signed
 * confirmation, and a paid plan sees no ad slots. No real provider: the test
 * signs Stripe-format events with the test-only secret in
 * playwright.m2.config.ts.
 */
const WEBHOOK_SECRET = "whsec_e2e_test_only_not_a_real_secret";

async function signIn(page: Page, email: string): Promise<number> {
  await page.goto("/account");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByText("Check your inbox")).toBeVisible();
  const res = await page.request.get(
    `/api/account/dev-outbox?to=${encodeURIComponent(email)}`,
  );
  const { messages } = (await res.json()) as { messages: { text: string }[] };
  const link = messages[0]?.text.match(/\/api\/account\/verify\?token=[^\s]+/)?.[0];
  await page.goto(link ?? "/");
  const me = (await (await page.request.get("/api/account/me")).json()) as {
    id: number;
  };
  return me.id;
}

/** The no-ads hint is written by the browser after /account hydrates; wait for it. */
async function noAdsHint(page: Page): Promise<boolean> {
  return (await page.context().cookies()).some(
    (c) => c.name === "mi_noads" && c.value === "1",
  );
}

async function stripeEvent(page: Page, type: string, object: Record<string, unknown>) {
  const payload = JSON.stringify({ type, data: { object } });
  const t = Math.floor(Date.now() / 1000);
  const v1 = createHmac("sha256", WEBHOOK_SECRET)
    .update(`${t}.${payload}`)
    .digest("hex");
  return page.request.post("/api/payments/stripe/webhook", {
    data: payload,
    headers: {
      "Content-Type": "application/json",
      "Stripe-Signature": `t=${t},v1=${v1}`,
    },
  });
}

test("a confirmed subscription sets Pro and hides ads; cancelling restores Free", async ({
  page,
}, info) => {
  const id = await signIn(page, `payer-${info.project.name}-${Date.now()}@example.com`);
  const meta = { user_id: String(id), plan: "pro" };

  // Free: the ad slot shows (staging placeholder).
  await page.goto("/quote/AAPL");
  await expect(page.locator("[data-ad-slot='quote-rail']")).toBeVisible();

  // An unsigned event changes nothing.
  const forged = await page.request.post("/api/payments/stripe/webhook", {
    data: JSON.stringify({
      type: "checkout.session.completed",
      data: { object: { id: "x", metadata: meta } },
    }),
    headers: { "Content-Type": "application/json", "Stripe-Signature": "t=1,v1=00" },
  });
  expect(forged.status()).toBe(400);

  const paid = await stripeEvent(page, "checkout.session.completed", {
    id: "cs_test_1",
    subscription: "sub_test_1",
    metadata: meta,
  });
  expect(((await paid.json()) as { applied: boolean }).applied).toBe(true);

  await page.goto("/account?upgraded=1");
  await expect(page.getByText("Welcome to Pro.")).toBeVisible();
  await expect(page.getByText(/Plan:\s*Pro/)).toBeVisible();
  await expect.poll(() => noAdsHint(page)).toBe(true);
  await page.goto("/quote/AAPL");
  await expect(page.locator("html")).toHaveAttribute("data-noads", "1");
  await expect(page.locator("[data-ad-slot='quote-rail']")).toBeHidden();

  // Pro gets the screener CSV.
  const csv = await page.request.get("/markets/screener/export.csv");
  expect(csv.status()).toBe(200);

  await stripeEvent(page, "customer.subscription.deleted", {
    id: "sub_test_1",
    metadata: meta,
  });
  await page.goto("/account");
  await expect(page.getByText(/Plan:\s*Free/)).toBeVisible();
  await expect.poll(() => noAdsHint(page)).toBe(false);
  await page.goto("/quote/AAPL");
  await expect(page.locator("[data-ad-slot='quote-rail']")).toBeVisible();
  expect((await page.request.get("/markets/screener/export.csv")).status()).toBe(403);
});

test("checkout: no plan can be bought until the owner sets prices", async ({
  page,
}, info) => {
  await signIn(page, `browser-${info.project.name}-${Date.now()}@example.com`);
  const res = await page.request.post("/api/payments/checkout", {
    data: { plan: "pro" },
  });
  expect(res.status()).toBe(400);
  await page.goto("/pricing");
  await expect(page.getByRole("button", { name: /^Subscribe to / })).toHaveCount(0);
  await expect(page.getByText("Subscriptions open soon.")).toHaveCount(3);
});
