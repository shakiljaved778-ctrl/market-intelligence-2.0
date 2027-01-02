import { afterEach, describe, expect, it, vi } from "vitest";
import { REPO_SWITCHES } from "@/content/flags";
import { flag, m2FlagsOn } from "@/lib/flags";

/** The repo switch file (content/flags.ts) turns settings on in every build. */
describe("repo switch file", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("turns its settings on with no environment variable", () => {
    vi.stubEnv("NEXT_PUBLIC_FLAGS_IGNORE_REPO", "");
    vi.stubEnv("NEXT_PUBLIC_FLAG_M2_WS1", "");
    for (const [name, on] of Object.entries(REPO_SWITCHES))
      if (on) expect(flag(name as keyof typeof REPO_SWITCHES), name).toBe(true);
  });

  it("keeps the owner's rollout: WS1–6, WS8, counts, m3Brand and m3Desks on; plans, payments, accounts, Pro, Ask, front page v2 off", () => {
    vi.stubEnv("NEXT_PUBLIC_FLAGS_IGNORE_REPO", "");
    for (const v of ["WS7", "PAYMENTS", "ACCOUNTS", "PRO", "ASK"])
      vi.stubEnv(`NEXT_PUBLIC_FLAG_M2_${v}`, "");
    vi.stubEnv("NEXT_PUBLIC_FRONTPAGE_V2", "");
    expect(m2FlagsOn()).toEqual([
      "m2Ws1",
      "m2Ws2",
      "m2Ws3",
      "m2Ws4",
      "m2Ws5",
      "m2Ws6",
      "m2Ws8",
      "m2Analytics",
      "frontPageBriefs",
      "financialLead",
      "m3Brand",
      "m3Desks",
      "frontPageGate",
    ]);
  });

  it("is ignored in test builds that set NEXT_PUBLIC_FLAGS_IGNORE_REPO=1", () => {
    vi.stubEnv("NEXT_PUBLIC_FLAGS_IGNORE_REPO", "1");
    vi.stubEnv("NEXT_PUBLIC_FLAG_M2_WS1", "");
    expect(flag("m2Ws1")).toBe(false);
  });
});
