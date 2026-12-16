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

describe("filler pools are served cache-first (2026-12-16)", () => {
  const markets = [
    { url: "https://images.pexels.com/photos/3/m.jpeg", credit: "M", creditUrl: "m" },
  ];
  const economy = [
    { url: "https://images.pexels.com/photos/4/e.jpeg", credit: "E", creditUrl: "e" },
  ];

  it("one database read refreshes every section pool; later reads skip the database", async () => {
    const calls: string[][] = [];
    vi.doMock("@/lib/db/queries/photos", () => ({
      dbPhotoSets: async (keys: string[]) => {
        calls.push(keys);
        return new Map([
          ["filler:markets", markets],
          ["filler:economy", economy],
        ]);
      },
    }));
    const kv = new Map<string, unknown>();
    vi.doMock("@/lib/cache/swr", () => ({
      cachePut: async (k: string, _t: number, v: unknown) => void kv.set(k, v),
      cacheGet: async (k: string) => kv.get(k) ?? null,
    }));
    const read = await import("./read");
    read.__resetFillerBackup();
    await read.readFillerSets(["filler:markets"]);
    expect(calls[0]).toEqual(
      expect.arrayContaining(["filler:markets", "filler:economy"]),
    );
    // A different pool, a pool the database lacks: no second read.
    expect(
      (await read.readFillerSets(["filler:economy"])).get("filler:economy"),
    ).toEqual(economy);
    expect((await read.readFillerSets(["filler:crypto"])).has("filler:crypto")).toBe(
      false,
    );
    expect(calls).toHaveLength(1);
  });

  it("a fresh instance with a fresh shared copy never touches the database", async () => {
    let dbCalls = 0;
    vi.doMock("@/lib/db/queries/photos", () => ({
      dbPhotoSets: async () => {
        dbCalls += 1;
        throw new Error("db timeout");
      },
    }));
    vi.doMock("@/lib/cache/swr", () => ({
      cachePut: async () => {},
      cacheGet: async (k: string) =>
        k === "fillers:pools:v2"
          ? { at: Date.now(), sets: [["filler:markets", markets]] }
          : null,
    }));
    const read = await import("./read");
    read.__resetFillerBackup();
    expect(
      (await read.readFillerSets(["filler:markets"])).get("filler:markets"),
    ).toEqual(markets);
    expect(dbCalls).toBe(0);
  });

  it("a stale shared copy is still used when the database read fails", async () => {
    vi.doMock("@/lib/db/queries/photos", () => ({
      dbPhotoSets: async () => {
        throw new Error("db timeout");
      },
    }));
    vi.doMock("@/lib/cache/swr", () => ({
      cachePut: async () => {},
      cacheGet: async (k: string) =>
        k === "fillers:pools:v2"
          ? { at: 0, sets: [["filler:markets", markets]] }
          : null,
    }));
    const read = await import("./read");
    read.__resetFillerBackup();
    expect(
      (await read.readFillerSets(["filler:markets"])).get("filler:markets"),
    ).toEqual(markets);
  });
});
