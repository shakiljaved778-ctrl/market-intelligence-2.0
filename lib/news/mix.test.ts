import { describe, expect, it } from "vitest";
import {
  allocate,
  BUCKETS,
  geoTags,
  MIX_CONFIG,
  selectMix,
  withinHours,
  type Bucket,
} from "./mix";
import type { Region } from "@/lib/curation/region";

interface S {
  slug: string;
  title: string;
  dek: string | null;
  region: Region;
  eventTime: string;
}

const NOW = Date.parse("2026-11-30T12:00:00Z");
let n = 0;
function story(region: Region, title = "Story", hoursAgo = 1): S {
  n += 1;
  return {
    slug: `s${n}`,
    title: `${title} ${n}`,
    dek: null,
    region,
    eventTime: new Date(NOW - hoursAgo * 3_600_000).toISOString(),
  };
}

describe("geo tags", () => {
  it("maps stored regions to mix buckets", () => {
    expect(geoTags(story("QA")).primary).toBe("qatar");
    expect(geoTags(story("AE")).primary).toBe("uae");
    expect(geoTags(story("SA")).primary).toBe("saudi");
    expect(geoTags(story("KW")).primary).toBe("mena");
    expect(geoTags(story("GLOBAL")).primary).toBe("global");
  });

  it("puts wider-MENA stories in the Middle East bucket", () => {
    expect(geoTags(story("GLOBAL", "Egypt's central bank holds rates")).primary).toBe(
      "mena",
    );
  });

  it("a Gulf-wide story goes to the first Gulf country it names", () => {
    const t = geoTags(story("GCC", "Saudi Arabia and Qatar sign energy pact"));
    expect(t.primary).toBe("saudi");
    expect(t.secondary).toContain("qatar");
  });

  it("a Gulf story naming the Fed is also tagged global", () => {
    expect(geoTags(story("AE", "UAE banks track the Fed")).secondary).toContain(
      "global",
    );
  });
});

describe("allocation", () => {
  it("follows 50/20/10/10/10 exactly for ten slots", () => {
    expect(allocate(10, MIX_CONFIG.shares)).toEqual({
      global: 5,
      qatar: 2,
      uae: 1,
      saudi: 1,
      mena: 1,
    });
  });

  it("always hands out exactly n slots", () => {
    for (let k = 0; k <= 13; k++) {
      const a = allocate(k, MIX_CONFIG.shares);
      expect(BUCKETS.reduce((s, b) => s + a[b], 0)).toBe(k);
    }
  });

  it("config shares sum to 100", () => {
    expect(BUCKETS.reduce((s, b) => s + MIX_CONFIG.shares[b], 0)).toBe(100);
  });
});

describe("selectMix", () => {
  const pool = [
    ...Array.from({ length: 8 }, () => story("GLOBAL")),
    ...Array.from({ length: 3 }, () => story("QA")),
    story("AE"),
    story("SA"),
    story("KW"),
  ];

  it("fills ten slots to the target when supply allows", () => {
    const r = selectMix(pool, 10);
    expect(r.picks).toHaveLength(10);
    expect(r.actual).toEqual({ global: 5, qatar: 2, uae: 1, saudi: 1, mena: 1 });
    expect(r.deviations).toEqual([]);
  });

  it("alternates Global and Middle East so the first cards show both", () => {
    const r = selectMix(pool, 10);
    const first = r.picks.slice(0, 2).map((p) => r.bucketOf.get(p));
    expect(first).toContain("global");
    expect(first.some((b) => b !== "global")).toBe(true);
  });

  it("backfills a short bucket down its chain and logs it", () => {
    const thin = [
      ...Array.from({ length: 8 }, () => story("GLOBAL")),
      story("AE"),
      story("AE"),
      story("SA"),
    ];
    const r = selectMix(thin, 10);
    const qatar = r.deviations.find((d) => d.bucket === "qatar")!;
    expect(qatar.wanted).toBe(2);
    expect(qatar.filled).toBe(0);
    expect(qatar.backfilledBy.uae).toBe(1);
    expect(r.picks).toHaveLength(10);
  });

  it("never pads: slots nobody can fill stay empty", () => {
    const r = selectMix([story("GLOBAL"), story("QA")], 10);
    expect(r.picks).toHaveLength(2);
    expect(r.deviations.reduce((s, d) => s + d.unfilled, 0)).toBe(8);
  });

  it("a preplaced global story counts towards the global quota", () => {
    const r = selectMix(pool, 9, { preplaced: ["global" as Bucket] });
    expect(r.actual.global).toBe(4);
    expect(r.picks).toHaveLength(9);
  });

  it("each story appears once", () => {
    const dup = [...pool, ...pool];
    const r = selectMix(dup, 10);
    expect(new Set(r.picks.map((p) => p.slug)).size).toBe(r.picks.length);
  });

  it("newest order sorts by time", () => {
    const r = selectMix(pool, 10, { order: "newest" });
    const times = r.picks.map((p) => Date.parse(p.eventTime));
    expect([...times].sort((a, b) => b - a)).toEqual(times);
  });
});

describe("freshness window", () => {
  it("drops stories older than the window", () => {
    const list = [story("GLOBAL", "x", 2), story("GLOBAL", "x", 7)];
    expect(withinHours(list, 6, NOW)).toHaveLength(1);
  });
});
