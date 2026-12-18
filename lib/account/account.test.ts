import { describe, expect, it } from "vitest";
import { alertEmail, evaluateAlert, PRICE_MAX_AGE_MS } from "./alerts";
import { checkAlert, checkWatchlist, cleanNewsletters, cleanSymbols } from "./limits";
import {
  LOGIN_TTL_MS,
  loginToken,
  oauthState,
  readLoginToken,
  readOauthState,
  readSession,
  sessionValue,
  SESSION_TTL_MS,
} from "./tokens";
import type { Alert } from "./types";

const SECRET = "test-secret-0123456789";

describe("sign-in tokens and sessions", () => {
  it("a login token reads back its email until it expires", () => {
    const t = loginToken("Reader@Example.com", SECRET, 1_000);
    expect(readLoginToken(t, SECRET, 1_000 + 60_000)).toBe("reader@example.com");
    expect(readLoginToken(t, SECRET, 1_000 + LOGIN_TTL_MS + 1)).toBeNull();
  });

  it("refuses a token signed with another secret or tampered with", () => {
    const t = loginToken("a@b.co", SECRET);
    expect(readLoginToken(t, "another-secret-0123456")).toBeNull();
    const [enc, sig] = t.split(".");
    const forged = Buffer.from(`login|evil@x.co|${Date.now()}`).toString("base64url");
    expect(readLoginToken(`${forged}.${sig}`, SECRET)).toBeNull();
    expect(readLoginToken(`${enc}.${sig}.x`, SECRET)).toBeNull();
  });

  it("a session token is not a login token, and expires", () => {
    const s = sessionValue(42, SECRET, 0);
    expect(readSession(s, SECRET, 1)).toBe(42);
    expect(readSession(s, SECRET, SESSION_TTL_MS + 1)).toBeNull();
    expect(readLoginToken(s, SECRET, 1)).toBeNull();
    expect(readSession(loginToken("a@b.co", SECRET), SECRET)).toBeNull();
  });

  it("an OAuth state is valid for ten minutes", () => {
    const st = oauthState(SECRET, 0);
    expect(readOauthState(st, SECRET, 60_000)).toBe(true);
    expect(readOauthState(st, SECRET, 11 * 60_000)).toBe(false);
  });
});

describe("plan limits", () => {
  const free = { plan: "free" as const };
  const pro = { plan: "pro" as const };

  it("cleans symbols", () => {
    expect(cleanSymbols(["aapl", " msft ", "AAPL", "bad sym", 3])).toEqual([
      "AAPL",
      "MSFT",
    ]);
  });

  it("a free account has one list of at most 10 symbols", () => {
    const ten = Array.from({ length: 10 }, (_, i) => `S${i}`);
    expect(checkWatchlist(free, [], "Watchlist", ten).ok).toBe(true);
    expect(checkWatchlist(free, [], "Watchlist", [...ten, "X"]).ok).toBe(false);
    expect(checkWatchlist(free, [], "Gulf", ["QNBK"]).ok).toBe(false);
    expect(
      checkWatchlist(pro, [{ list: "Watchlist", symbol: "A" }], "Gulf", ["QNBK"]).ok,
    ).toBe(true);
  });

  it("validates alerts and the free allowance of 3", () => {
    expect(
      checkAlert(free, [], { kind: "price", target: "aapl", thresholdPct: 3 }),
    ).toEqual({
      ok: true,
      alert: { kind: "price", target: "AAPL", thresholdPct: 3 },
    });
    expect(
      checkAlert(free, [], { kind: "price", target: "AAPL", thresholdPct: 4 }).ok,
    ).toBe(false);
    expect(checkAlert(free, [], { kind: "news", target: "Apple" })).toEqual({
      ok: true,
      alert: { kind: "news", target: "apple", thresholdPct: null },
    });
    expect(checkAlert(free, [], { kind: "crypto", target: "BTC" }).ok).toBe(false);
    const three = [1, 2, 3].map((id) => alert({ id, target: `S${id}` }));
    expect(checkAlert(free, three, { kind: "filing", target: "MSFT" }).ok).toBe(false);
    expect(checkAlert(pro, three, { kind: "filing", target: "MSFT" }).ok).toBe(true);
    expect(
      checkAlert(pro, three, { kind: "price", target: "S1", thresholdPct: 3 }).ok,
    ).toBe(false);
  });

  it("keeps only known newsletters", () => {
    expect(cleanNewsletters(["morning", "evil", "gcc", "morning"])).toEqual([
      "morning",
      "gcc",
    ]);
  });
});

function alert(over: Partial<Alert> = {}): Alert {
  return {
    id: 1,
    userId: 7,
    kind: "price",
    target: "AAPL",
    thresholdPct: 3,
    active: true,
    createdAt: "2026-12-10T00:00:00.000Z",
    lastFiredAt: null,
    lastKey: null,
    ...over,
  };
}

describe("alert evaluation", () => {
  const now = Date.parse("2026-12-11T15:00:00Z");
  const price = (changePct: number, asOf = "2026-12-11T14:30:00.000Z") => ({
    symbol: "AAPL",
    changePct,
    priceUsd: 200,
    source: "finnhub",
    asOf,
  });

  it("fires a price alert once per day, with source and time", () => {
    const f = evaluateAlert(alert(), { price: price(-3.4) }, now);
    expect(f?.key).toBe("AAPL:2026-12-11");
    expect(f?.line).toContain("▼ down −3.40%");
    expect(f?.line).toContain("finnhub, 2026-12-11 14:30 UTC");
    expect(
      evaluateAlert(alert({ lastKey: "AAPL:2026-12-11" }), { price: price(-3.4) }, now),
    ).toBe(null);
  });

  it("does not fire below the threshold, on a stale price or when inactive", () => {
    expect(evaluateAlert(alert(), { price: price(2.9) }, now)).toBeNull();
    const old = new Date(now - PRICE_MAX_AGE_MS - 1).toISOString();
    expect(evaluateAlert(alert(), { price: price(5, old) }, now)).toBeNull();
    expect(
      evaluateAlert(alert({ active: false }), { price: price(5) }, now),
    ).toBeNull();
    expect(evaluateAlert(alert(), { price: null }, now)).toBeNull();
  });

  it("fires news and filing alerts only for stories after the alert or last firing", () => {
    const stories = [
      { slug: "old", title: "Old", eventTime: "2026-12-09T10:00:00Z" },
      { slug: "new-1", title: "Apple files 8-K", eventTime: "2026-12-11T09:00:00Z" },
      { slug: "new-2", title: "Apple names CFO", eventTime: "2026-12-11T12:00:00Z" },
    ];
    const news = alert({ kind: "news", target: "apple", thresholdPct: null });
    const f = evaluateAlert(news, { stories }, now);
    expect(f?.key).toBe("new-2");
    expect(f?.line).toBe("New story on apple: Apple names CFO (and 1 more)");
    expect(f?.href).toBe("/news/new-2");
    const fired = { ...news, lastKey: "new-2", lastFiredAt: "2026-12-11T12:30:00Z" };
    expect(evaluateAlert(fired, { stories }, now)).toBeNull();
    const filing = alert({ kind: "filing", target: "AAPL", thresholdPct: null });
    expect(evaluateAlert(filing, { stories }, now)?.line).toMatch(
      /^New SEC filing for AAPL/,
    );
    expect(evaluateAlert(filing, { stories: [] }, now)).toBeNull();
  });

  it("builds one email per reader with the not-advice line, escaped", () => {
    const e = alertEmail(
      [
        { alertId: 1, userId: 7, key: "k", line: "A <b>&</b>", href: "/quote/A" },
        { alertId: 2, userId: 7, key: "k2", line: "B", href: "/news/b" },
      ],
      "https://www.mizaan.tech",
    );
    expect(e.subject).toBe("Mizaan alerts: 2 updates");
    expect(e.html).toContain("A &lt;b&gt;&amp;&lt;/b&gt;");
    expect(e.html).toContain('href="https://www.mizaan.tech/quote/A"');
    expect(e.text).toContain("not investment advice");
  });
});
