import { describe, expect, it } from "vitest";
import { mergeSameEvents, sameEvent } from "./merge-events";
import type { WireCluster } from "./read";

const c = (slug: string, title: string, over: Partial<WireCluster> = {}) =>
  ({
    slug,
    title,
    sourceTitle: title,
    entities: ["ADGM"],
    topics: ["regulation"],
    tickers: [],
    sourceIds: [slug],
    sourceCount: 1,
    articleIds: [slug.length],
    eventTime: "2026-12-09T10:00:00Z",
    ...over,
  }) as unknown as WireCluster;

describe("same-event merge (5.5)", () => {
  it("merges two reports of one event and counts their sources", () => {
    const a = c("a", "ADGM unveils Global Family Office Programme to serve demand");
    const b = c("b", "ADGM unveils Global Family Office Programme", {
      eventTime: "2026-12-10T08:00:00Z",
    });
    expect(sameEvent(a, b)).toBe(true);
    const out = mergeSameEvents([{ cluster: a }, { cluster: b }]);
    expect(out).toHaveLength(1);
    expect(out[0]!.cluster.sourceCount).toBe(2);
  });

  it("keeps different events apart", () => {
    const a = c("a", "ADGM unveils Global Family Office Programme");
    expect(sameEvent(a, c("b", "ADGM fines a broker over client money"))).toBe(false);
    expect(
      sameEvent(
        a,
        c("c", "ADGM unveils Global Family Office Programme", { entities: ["DIFC"] }),
      ),
    ).toBe(false);
    expect(
      sameEvent(
        a,
        c("d", "ADGM unveils Global Family Office Programme", {
          eventTime: "2026-12-13T10:00:00Z",
        }),
      ),
    ).toBe(false);
  });
});
