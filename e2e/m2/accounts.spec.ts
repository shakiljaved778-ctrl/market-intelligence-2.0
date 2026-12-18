import { expect, test, type APIRequestContext } from "@playwright/test";

/**
 * Mizaan 2.0 §10.1–10.2 acceptance: sign up → watchlist → alert email, end to
 * end. Demo build: the in-memory account store and the demo outbox stand in
 * for Postgres and Resend (both 404 in production).
 */

interface Message {
  to: string;
  subject: string;
  text: string;
}

async function inbox(request: APIRequestContext, to: string): Promise<Message[]> {
  const res = await request.get(`/api/account/dev-outbox?to=${encodeURIComponent(to)}`);
  expect(res.ok()).toBe(true);
  return ((await res.json()) as { messages: Message[] }).messages;
}

test("sign up by emailed link, save a watchlist, get an alert email", async ({
  page,
}, info) => {
  const email = `reader-${info.project.name}-${Date.now()}@example.com`;

  // Sign up: the page emails a link; nothing reveals whether the address exists.
  await page.goto("/account");
  await page.getByLabel("Email address").fill(email);
  await page.getByRole("button", { name: "Email me a link" }).click();
  await expect(page.getByText("Check your inbox")).toBeVisible();

  const [signIn] = await inbox(page.request, email);
  expect(signIn?.subject).toBe("Your Mizaan sign-in link");
  const link = signIn?.text.match(/\/api\/account\/verify\?token=[^\s]+/)?.[0];
  expect(link).toBeTruthy();
  await page.goto(link ?? "/");
  await expect(page).toHaveURL(/\/account\?welcome=1$/);
  await expect(page.getByText("Your account is ready.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Your account" })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();

  // A link works once.
  const again = await page.request.get(link ?? "/", { maxRedirects: 0 });
  expect(again.headers()["location"]).toBe("/account?error=used");

  // Watchlist: saved to the account; the free plan holds 10 symbols.
  await page.getByLabel("Symbol to add").fill("tsla");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(
    page
      .getByRole("list", { name: "Saved symbols" })
      .getByRole("link", { name: "TSLA" }),
  ).toBeVisible();
  const eleven = Array.from({ length: 11 }, (_, i) => `S${i}`);
  const tooMany = await page.request.put("/api/account/watchlist", {
    data: { list: "Watchlist", symbols: eleven },
  });
  expect(tooMany.status()).toBe(403);
  expect(((await tooMany.json()) as { error: string }).error).toContain("10 symbols");

  // Alert: TSLA moving 2% or more (the sample data has it at +2.62%).
  await page.getByLabel("Alert type").selectOption("price");
  await page.getByLabel("Symbol", { exact: true }).fill("TSLA");
  await page.getByLabel("Daily move of at least").selectOption("2");
  await page.getByRole("button", { name: "Add alert" }).click();
  await expect(
    page
      .getByRole("list", { name: "Your alerts" })
      .getByText("TSLA moves 2% or more in a day"),
  ).toBeVisible();

  // The alert job emails it once, with the price's source and time.
  const run = await page.request.get("/api/cron/alerts");
  expect(run.ok()).toBe(true);
  const alertMail = (await inbox(page.request, email)).find((m) =>
    m.subject.startsWith("Mizaan alert"),
  );
  expect(alertMail?.text).toMatch(
    /TSLA ▲ up \+2\.62% at US\$[\d.]+ \(demo, \d{4}-\d\d-\d\d \d\d:\d\d UTC\)/,
  );
  expect(alertMail?.text).toContain("not investment advice");
  await page.request.get("/api/cron/alerts");
  const alertsSent = (await inbox(page.request, email)).filter((m) =>
    m.subject.startsWith("Mizaan alert"),
  );
  expect(alertsSent).toHaveLength(1);

  // Sign out.
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("button", { name: "Email me a link" })).toBeVisible();
});

test("account APIs refuse a signed-out reader and a cross-site request", async ({
  request,
}) => {
  expect((await request.get("/api/account/watchlist")).status()).toBe(401);
  const cross = await request.post("/api/account/login", {
    data: { email: "x@example.com" },
    headers: { Origin: "https://evil.example" },
  });
  expect(cross.status()).toBe(403);
  const bad = await request.get("/api/account/verify?token=forged.token", {
    maxRedirects: 0,
  });
  expect(bad.headers()["location"]).toBe("/account?error=expired");
});
