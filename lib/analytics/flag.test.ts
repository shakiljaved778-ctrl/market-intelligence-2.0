import { afterEach, describe, expect, it, vi } from "vitest";
import { flag } from "@/lib/flags";

/** Usage counts have their own setting; WS7 still includes them. */
describe("m2Analytics", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is on with NEXT_PUBLIC_FLAG_M2_ANALYTICS alone, without plans or ads", () => {
    vi.stubEnv("NEXT_PUBLIC_FLAG_M2_ANALYTICS", "1");
    vi.stubEnv("NEXT_PUBLIC_FLAG_M2_WS7", "");
    expect(flag("m2Analytics")).toBe(true);
    expect(flag("m2Ws7")).toBe(false);
  });

  it("is on with WS7, as before", () => {
    vi.stubEnv("NEXT_PUBLIC_FLAG_M2_ANALYTICS", "");
    vi.stubEnv("NEXT_PUBLIC_FLAG_M2_WS7", "1");
    expect(flag("m2Analytics")).toBe(true);
  });

  it("is off with neither", () => {
    vi.stubEnv("NEXT_PUBLIC_FLAG_M2_ANALYTICS", "");
    vi.stubEnv("NEXT_PUBLIC_FLAG_M2_WS7", "");
    expect(flag("m2Analytics")).toBe(false);
  });
});

describe("m2FlagsOn", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("lists exactly the Mizaan 2.0 settings that are on", async () => {
    const { m2FlagsOn } = await import("@/lib/flags");
    for (const v of [
      "WS1",
      "WS2",
      "WS3",
      "WS4",
      "WS5",
      "WS6",
      "PRO",
      "ASK",
      "WS7",
      "ACCOUNTS",
      "PAYMENTS",
      "WS8",
      "ANALYTICS",
    ])
      vi.stubEnv(`NEXT_PUBLIC_FLAG_M2_${v}`, "");
    vi.stubEnv("NEXT_PUBLIC_FLAG_M2_WS1", "1");
    vi.stubEnv("NEXT_PUBLIC_FLAG_M2_ANALYTICS", "true");
    expect(m2FlagsOn()).toEqual(["m2Ws1", "m2Analytics"]);
  });
});
