import { describe, expect, it } from "vitest";
import { entityLinksFor } from "./entities";
import type { DbWireRow } from "@/lib/db/queries/wire";

const row = (over: Partial<DbWireRow>): DbWireRow =>
  ({
    slug: "s",
    title: "Bank of Japan holds rates",
    primaryDek: null,
    entities: [],
    primarySourceId: null,
    eventTime: "2026-12-03T10:00:00.000Z",
    members: [
      {
        headline: "Bank of Japan holds rates",
        dek: null,
        sourceName: "x",
        url: "u",
        publishedAt: "2026-12-03T10:00:00.000Z",
      },
    ],
    ...over,
  }) as DbWireRow;

describe("entity index sync (v3 Phase 3B)", () => {
  it("links a story to its entities", () => {
    const [l] = entityLinksFor([row({})], () => null);
    expect(l?.entities.map((e) => e.slug)).toContain("bank-of-japan");
  });

  it("skips non-English and excluded stories", () => {
    const foreign = row({
      slug: "ru",
      title: "Банк Японии сохранил ставку",
      members: [
        {
          headline: "Банк Японии сохранил ставку",
          dek: null,
          sourceName: "x",
          url: "u",
          publishedAt: "2026-12-03T10:00:00.000Z",
        },
      ],
    });
    const qcb = row({ slug: "qcb", title: "Qatar Central Bank keeps rates unchanged" });
    expect(entityLinksFor([foreign, qcb], () => null)).toEqual([]);
  });
});
