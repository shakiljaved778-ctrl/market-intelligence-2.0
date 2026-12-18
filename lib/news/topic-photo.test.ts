import { describe, expect, it } from "vitest";
import type { FillerPhoto } from "./filler";
import {
  assignTopicPhotos,
  PHOTO_TOPICS,
  photoTopicFor,
  topicPoolKey,
  topicPoolQueries,
  wantsTopicPhoto,
} from "./topic-photo";
import type { Region } from "@/lib/curation/region";
import type { ImageKind } from "./image-resolver";

const topic = (headline: string) => photoTopicFor(headline)?.id ?? null;

const photo = (n: number): FillerPhoto => ({
  url: `https://images.pexels.com/photos/${n}/p.jpeg`,
  credit: `P${n}`,
  creditUrl: `https://www.pexels.com/@p${n}`,
});

const story = (
  title: string,
  opts: {
    section?: string;
    region?: Region;
    imageUrl?: string | null;
    imageKind?: ImageKind;
  } = {},
) => ({
  title,
  section: opts.section ?? "markets",
  region: opts.region ?? ("GLOBAL" as Region),
  imageUrl: opts.imageUrl ?? null,
  imageCredit: null as { credit: string; creditUrl: string } | null,
  imageKind: opts.imageKind ?? ("art" as ImageKind),
  imageAlt: undefined as string | undefined,
});

describe("photoTopicFor — the subject a headline names", () => {
  it("matches the owner's screenshot stories", () => {
    expect(topic("Oil Prices Fall 0.81% in Global Markets")).toBe("oil");
    expect(
      topic(
        "Dollar Strengthens to 20-Month High Against Euro as Major Currencies Slide",
      ),
    ).toBe("fx");
  });

  it("picks specific subjects before places, and places before generic stocks", () => {
    expect(topic("Bank of Japan holds rates at 0.5%")).toBe("boj");
    expect(topic("Fed cuts rates by 25 basis points")).toBe("fed");
    expect(topic("Japanese stocks fall as yen firms")).toBe("fx");
    expect(topic("Nikkei falls 2% on export worries")).toBe("trade");
    expect(topic("Nikkei falls 2% in Tokyo trading")).toBe("japan");
    expect(topic("European shares slide at the open")).toBe("europe");
    expect(topic("Stocks hit a record high")).toBe("wallstreet");
    expect(topic("S&P 500 closes at a record")).toBe("wallstreet");
    expect(topic("Gold hits a record above $4,000")).toBe("gold");
    expect(topic("Bitcoin slides below $90,000")).toBe("crypto");
    expect(topic("Reddit-backed firm files for Hong Kong IPO")).toBe("ipo");
  });

  it("does not mistake look-alike words", () => {
    expect(topic("Goldman Sachs beats estimates")).toBe("banks");
    // "us" the pronoun is not the United States.
    expect(topic("What the quarter tells us")).toBeNull();
    expect(topic("US jobless claims rise")).toBe("us");
  });

  it("returns null when the headline names nothing a photo can show", () => {
    expect(topic("Quarterly outlook: what to watch")).toBeNull();
  });

  it("has searches for every topic, with unique ids", () => {
    const ids = PHOTO_TOPICS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const [pool, queries] of Object.entries(topicPoolQueries())) {
      expect(pool.startsWith("topic-")).toBe(true);
      expect(queries.length).toBeGreaterThan(0);
    }
  });

  it("never searches for the generic photos the 7.1 resolver banned", () => {
    const all = Object.values(topicPoolQueries()).flat().join(" | ");
    expect(all).not.toMatch(
      /stock market trading|business finance city|trading screen|handshake|candlestick/,
    );
  });
});

describe("wantsTopicPhoto", () => {
  it("only international finance stories on drawn art", () => {
    expect(wantsTopicPhoto(story("Oil falls"))).toBe(true);
    expect(wantsTopicPhoto(story("Oil falls", { region: "QA" }))).toBe(false);
    expect(wantsTopicPhoto(story("Oil falls", { section: "sports" }))).toBe(false);
    expect(
      wantsTopicPhoto(story("Oil falls", { imageKind: "chart", imageUrl: "/c" })),
    ).toBe(false);
    expect(
      wantsTopicPhoto(
        story("Oil falls", { imageKind: "photo", imageUrl: "https://x" }),
      ),
    ).toBe(false);
  });

  it("replaces a generic stored photo (kind stock) with the topic photo", () => {
    expect(
      wantsTopicPhoto(
        story("Oil falls", { imageKind: "stock", imageUrl: "https://generic" }),
      ),
    ).toBe(true);
  });
});

describe("assignTopicPhotos", () => {
  const pools = new Map([
    [topicPoolKey("oil"), [photo(1), photo(2)]],
    [topicPoolKey("fx"), [photo(3)]],
  ]);

  it("gives each matched story a credited photo from its topic pool", () => {
    const [oil, fx, none] = assignTopicPhotos(
      [story("Oil prices fall"), story("Dollar hits 20-month high"), story("Outlook")],
      pools,
    );
    expect(oil!.imageUrl).toBe(photo(1).url);
    expect(oil!.imageKind).toBe("photo");
    expect(oil!.imageCredit).toEqual({ credit: "P1", creditUrl: photo(1).creditUrl });
    expect(oil!.imageAlt).toMatch(/^Illustrative photo \(oil\): Oil prices fall/);
    expect(fx!.imageUrl).toBe(photo(3).url);
    expect(none!.imageUrl).toBeNull();
    expect(none!.imageKind).toBe("art");
  });

  it("does not repeat a photo while the pool has unused ones", () => {
    const out = assignTopicPhotos(
      [story("Oil falls"), story("Brent rises"), story("Crude steadies")],
      pools,
    );
    expect(out[0]!.imageUrl).toBe(photo(1).url);
    expect(out[1]!.imageUrl).toBe(photo(2).url);
    // Pool exhausted: cycles rather than leaving a blank card.
    expect(out[2]!.imageUrl).not.toBeNull();
  });

  it("skips a photo another story on the page already shows", () => {
    const out = assignTopicPhotos(
      [
        story("Gulf story", {
          region: "QA",
          imageKind: "photo",
          imageUrl: photo(1).url,
        }),
        story("Oil falls"),
      ],
      pools,
    );
    expect(out[1]!.imageUrl).toBe(photo(2).url);
  });

  it("leaves Gulf stories, charts and empty pools alone", () => {
    const chart = story("Oil falls", {
      imageKind: "chart",
      imageUrl: "/api/chart-image",
    });
    const gulf = story("Oil falls", { region: "SA" });
    const out = assignTopicPhotos([chart, gulf, story("Gold rises")], pools);
    expect(out[0]).toEqual(chart);
    expect(out[1]).toEqual(gulf);
    expect(out[2]!.imageUrl).toBeNull();
  });
});

describe("front page enhancement 6.5 (m3Desks)", () => {
  it("drops a generic photo on a finance story and any repeated photo", async () => {
    const { dropGenericPhotos } = await import("./topic-photo");
    const base = {
      title: "Story",
      section: "markets",
      region: "GLOBAL" as const,
      imageCredit: { credit: "x", creditUrl: "y" },
    };
    const out = dropGenericPhotos([
      { ...base, imageUrl: "https://p/meeting.jpg", imageKind: "stock" as const },
      { ...base, imageUrl: "https://p/refinery.jpg", imageKind: "photo" as const },
      { ...base, imageUrl: "https://p/refinery.jpg", imageKind: "photo" as const },
      {
        ...base,
        region: "QA" as const,
        imageUrl: "https://p/doha.jpg",
        imageKind: "stock" as const,
      },
      { ...base, imageUrl: "https://p/chart.png", imageKind: "chart" as const },
    ]);
    expect(out.map((i) => i.imageKind)).toEqual([
      "art",
      "photo",
      "art",
      "stock",
      "chart",
    ]);
    expect(out[0]!.imageUrl).toBeNull();
  });

  it("gives private-equity and venture fund raises the funds photos", async () => {
    const { vi } = await import("vitest");
    vi.stubEnv("NEXT_PUBLIC_FLAG_M3_DESKS", "1");
    try {
      for (const h of [
        "J.F. Lehman & Company Raises $4 Billion for Oversubscribed Fund VII",
        "Blackstone closes $20 billion private equity fund",
        "Sequoia raises $2 billion for new venture fund",
      ])
        expect(topic(h)).toBe("funds");
      // A startup's own funding round, an IPO or a market move is not one.
      expect(topic("Brent closes up 2% as hedge-fund buying returns")).not.toBe(
        "funds",
      );
      expect(topic("Chip designer's oversubscribed IPO raises $1 billion")).not.toBe(
        "funds",
      );
      expect(topic("Mottu raises $125 million in Series C funding round")).not.toBe(
        "funds",
      );
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
