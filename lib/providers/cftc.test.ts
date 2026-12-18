import { describe, expect, it } from "vitest";
import { parseCot } from "./cftc";

const row = (
  code: string,
  date: string,
  long: number,
  short: number,
  dl: number,
  ds: number,
) => ({
  cftc_contract_market_code: code,
  market_and_exchange_names: `MARKET ${code}`,
  report_date_as_yyyy_mm_dd: `${date}T00:00:00.000`,
  open_interest_all: "2000000",
  noncomm_positions_long_all: String(long),
  noncomm_positions_short_all: String(short),
  change_in_noncomm_long_all: String(dl),
  change_in_noncomm_short_all: String(ds),
});

describe("CFTC Commitments of Traders (7.2)", () => {
  it("keeps the latest Tuesday per market and computes net and weekly change", () => {
    const rows = parseCot([
      row("13874A", "2026-12-09", 300_000, 350_000, 1_000, 2_000),
      row("13874A", "2026-12-16", 320_000, 340_000, 20_000, -10_000),
      row("088691", "2026-12-16", 250_000, 50_000, -5_000, 1_000),
      row("999999", "2026-12-16", 1, 2, 3, 4),
    ]);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      label: "S&P 500 (E-mini)",
      reportDate: "2026-12-16",
      net: -20_000,
      netChange: 30_000,
    });
    expect(rows[1]).toMatchObject({ label: "Gold", net: 200_000, netChange: -6_000 });
  });

  it("drops rows it cannot read", () => {
    expect(parseCot([{ cftc_contract_market_code: "13874A" }])).toEqual([]);
  });
});
