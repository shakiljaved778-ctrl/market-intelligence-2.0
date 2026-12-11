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
