import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.resetModules();
  vi.doUnmock("@/lib/db/queries/photos");
  vi.doUnmock("@/lib/cache/swr");
});

describe("filler photos survive a slow database read (2026-11-28)", () => {
  it("reuses the last good pools when the read fails", async () => {
    const pool = [
      { url: "https://images.pexels.com/photos/1/a.jpeg", credit: "A", creditUrl: "x" },
    ];
    let fail = false;
    vi.doMock("@/lib/db/queries/photos", () => ({
      dbPhotoSets: async () => {
        if (fail) throw new Error("db timeout");
        return new Map([["filler:markets", pool]]);
      },
    }));
    const kv = new Map<string, unknown>();
    vi.doMock("@/lib/cache/swr", () => ({
      cachePut: async (k: string, _t: number, v: unknown) => void kv.set(k, v),
      cacheGet: async (k: string) => kv.get(k) ?? null,
    }));
    const read = await import("./read");
    read.__resetFillerBackup();
    expect(
      (await read.readFillerSets(["filler:markets"])).get("filler:markets"),
    ).toEqual(pool);
    fail = true;
    expect(
      (await read.readFillerSets(["filler:markets"])).get("filler:markets"),
    ).toEqual(pool);
  });

  it("a fresh instance uses the shared copy", async () => {
    const pool = [
      { url: "https://images.pexels.com/photos/2/b.jpeg", credit: "B", creditUrl: "y" },
    ];
    vi.doMock("@/lib/db/queries/photos", () => ({
      dbPhotoSets: async () => {
        throw new Error("db timeout");
      },
    }));
    vi.doMock("@/lib/cache/swr", () => ({
      cachePut: async () => {},
      cacheGet: async () => [["filler:economy", pool]],
    }));
    const read = await import("./read");
    read.__resetFillerBackup();
    expect(
      (await read.readFillerSets(["filler:economy"])).get("filler:economy"),
    ).toEqual(pool);
  });
});
