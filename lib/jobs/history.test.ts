import { describe, expect, it } from "vitest";
import { planHistoryRefresh } from "./tasks";
import { equityHistorySymbols, historySymbols } from "./tracked";

const NOW = new Date("2026-11-19T22:00:00Z");

describe("price history refresh plan", () => {
  it("fetches a month for complete, current symbols and five years otherwise", () => {
    const spans = new Map([
      ["AAPL", { first: "2021-11-19", last: "2026-11-18" }],
      ["MSFT", { first: "2021-11-19", last: "2026-10-01" }], // stale
      ["META", { first: "2026-10-20", last: "2026-11-18" }], // too shallow
    ]);
    const plan = planHistoryRefresh(["AAPL", "MSFT", "META", "NVDA"], spans, NOW);
    expect(plan.recent).toEqual(["AAPL"]);
    expect(plan.full).toEqual(["MSFT", "META", "NVDA"]);
  });

  it("caps full fills per run; the rest wait for the next run", () => {
    const plan = planHistoryRefresh(["A", "B", "C"], new Map(), NOW, 2);
    expect(plan.full).toEqual(["A", "B"]);
    expect(plan.recent).toEqual([]);
  });

  it("rests a symbol whose full fetch was tried, so the rest get a turn (m2 §6.5)", () => {
    const spans = new Map([["ANT", { first: "2026-11-19", last: "2026-11-18" }]]);
    const tried = new Set(["LLY", "ANT"]);
    const plan = planHistoryRefresh(["LLY", "ANT", "HD", "MCD"], spans, NOW, 2, tried);
    // LLY has nothing and rests; ANT is shallow but current, so it keeps its month.
    expect(plan.full).toEqual(["HD", "MCD"]);
    expect(plan.recent).toEqual(["ANT"]);
  });

  it("puts the index, sector and country funds first (front page enhancement)", () => {
    const syms = historySymbols();
    expect(syms.slice(0, 5)).toEqual(["SPY", "QQQ", "ONEQ", "DIA", "IWM"]);
    for (const f of ["XLK", "XLRE", "QAT", "KSA", "UAE", "EWY"])
      expect(syms).toContain(f);
    expect(new Set(syms).size).toBe(syms.length);
  });

  it("never adds a fund to the stock universe", async () => {
    const { instrumentBySymbol } = await import("@/content/instruments");
    const { fundHistorySymbols } = await import("@/content/funds");
    for (const f of fundHistorySymbols()) expect(instrumentBySymbol(f)).toBeNull();
  });

  it("covers every tracked equity, core symbols first, no crypto", () => {
    const syms = equityHistorySymbols();
    expect(syms[0]).toBe("AAPL");
    expect(syms).toContain("ANT");
    expect(syms).not.toContain("BTC");
    expect(new Set(syms).size).toBe(syms.length);
  });

  it("keeps every ETF desk symbol in the history job (front page enhancement 7.1)", async () => {
    const { etfDeskSymbols } = await import("@/content/etf-desk");
    const syms = new Set(historySymbols());
    for (const f of etfDeskSymbols()) expect(syms.has(f), f).toBe(true);
  });
});
