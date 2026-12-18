import { describe, expect, it } from "vitest";
import { PLANS } from "@/content/plans";
import { can } from "./entitlements";

describe("entitlements (m2 §10.3)", () => {
  it("free (and anonymous) readers get none of the paid features", () => {
    expect(can(null, "screener.csv")).toBe(false);
    expect(can({ plan: "free" }, "ads.hidden")).toBe(false);
  });
  it("paid plans get theirs", () => {
    expect(can({ plan: "pro" }, "screener.csv")).toBe(true);
    expect(can({ plan: "institutional" }, "alerts")).toBe(true);
  });
  it("no paid price is invented: every paid plan's price is unset until the owner sets it", () => {
    for (const p of PLANS.filter((p) => p.id !== "free"))
      expect(p.priceUsdMonthly).toBeNull();
  });
});
