import { describe, expect, it } from "vitest";
import { videoSlots } from "./slots";

const NOW = Date.parse("2026-12-18T12:00:00Z");
const v = (channel: string, daysAgo: number, title = `Video from ${channel}`) => ({
  videoId: `${channel}-${daysAgo}`,
  channel,
  title,
  publishedAt: new Date(NOW - daysAgo * 86_400_000).toISOString(),
  thumbnailUrl: "https://i.ytimg.com/vi/x/hqdefault.jpg",
});

describe("video slots (6.6)", () => {
  it("takes up to three, each from a different channel, newest first", () => {
    const out = videoSlots(
      [v("fed", 1), v("fed", 2), v("ecb", 3), v("imf", 4), v("nasdaq", 5)],
      NOW,
    );
    expect(out.map((x) => x.channel)).toEqual(["fed", "ecb", "imf"]);
  });
  it("drops videos older than 14 days and list names posing as titles", () => {
    const out = videoSlots(
      [v("fed", 1, "Latest videos"), v("ecb", 20), v("imf", 2)],
      NOW,
    );
    expect(out.map((x) => x.channel)).toEqual(["imf"]);
  });
  it("returns nothing rather than filler", () => {
    expect(videoSlots([], NOW)).toEqual([]);
  });
});
