import { describe, expect, it } from "vitest";
import { shariaLensFor, SHARIA_LENS } from "@/content/sharia-lens";
import { isIslamicFinance, islamicFinanceStories } from "./sharia";
import type { WireCluster } from "./read";

const NOW = Date.parse("2026-12-18T12:00:00Z");
const s = (title: string, hoursAgo = 2): WireCluster =>
  ({
    slug: title,
    title,
    dek: null,
    eventTime: new Date(NOW - hoursAgo * 3_600_000).toISOString(),
  }) as WireCluster;

describe("islamic_finance tag (8.2)", () => {
  it("tags sukuk, Islamic banks, takaful, standards and Sharia funds", () => {
    for (const t of [
      "Saudi Arabia prices $5 billion sukuk",
      "Dubai Islamic Bank profit rises 12%",
      "Takaful operator lifts gross contributions",
      "AAOIFI issues new standard on sukuk",
      "New Shariah-compliant ETF lists in London",
    ])
      expect(isIslamicFinance(s(t)), t).toBe(true);
    expect(isIslamicFinance(s("Fed holds rates steady"))).toBe(false);
  });
  it("keeps the newest of the last seven days", () => {
    const out = islamicFinanceStories(
      [
        s("Old sukuk deal", 24 * 9),
        s("Sukuk issuance hits record", 5),
        s("Islamic bank merger", 1),
      ],
      NOW,
    );
    expect(out.map((c) => c.title)).toEqual([
      "Islamic bank merger",
      "Sukuk issuance hits record",
    ]);
  });
});

describe("Sharia lens (8.3)", () => {
  it("shows nothing until a note is approved", () => {
    expect(SHARIA_LENS.every((n) => n.published === false)).toBe(true);
    expect(shariaLensFor("Saudi Arabia prices sukuk")).toBeNull();
  });
});
