import { flag } from "@/lib/flags";
import { currentViewer } from "@/lib/account/session";
import { can } from "@/lib/monetise/entitlements";
import { candleRanges } from "@/lib/db/queries/candles";
import { dbLatestValuations } from "@/lib/db/queries/fundamentals";
import { parseScreen, passesScreen, type Valuations } from "@/lib/market/screen";
import { readUniverse } from "@/lib/market/read";
import { position52w, screenerCsv } from "@/lib/market/screener-extra";

/**
 * Mizaan 2.0 (§8.6): the screener's current view as CSV — the same filters as
 * /markets/screener, every matching row (not one page), each price with its
 * source and time. Reads stored values only. Behind NEXT_PUBLIC_FLAG_M2_WS5;
 * the master prompt makes this a Pro feature once accounts exist (WS7).
 */
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<Response> {
  if (!flag("m2Ws5")) return new Response("Not found", { status: 404 });
  // With plans on (WS7), CSV export is a Pro feature. The reader's plan comes
  // from their account (m2Accounts); signed out, it is the free plan.
  if (flag("m2Ws7") && !can(await currentViewer(), "screener.csv"))
    return new Response("CSV export is part of Mizaan Pro.", { status: 403 });
  const sp = new URL(request.url).searchParams;
  const get = (k: string) => sp.get(k) ?? "";
  const assetClass = get("assetClass");
  const exchange = get("exchange");
  const direction = get("direction");
  const dataV3 = flag("dataV3");
  const screen = parseScreen((k) => (dataV3 ? get(k) : ""));
  const all = await readUniverse();
  const valuations: Valuations =
    dataV3 && (screen.maxPe || screen.minYield)
      ? await dbLatestValuations().catch(() => new Map())
      : new Map();
  const rows = all
    .filter((r) => {
      if (assetClass && r.assetClass !== assetClass) return false;
      if (exchange && r.exchange !== exchange) return false;
      if (direction === "gainers" && r.changePct <= 0) return false;
      if (direction === "losers" && r.changePct >= 0) return false;
      if (dataV3 && !passesScreen(r, screen, valuations)) return false;
      return true;
    })
    .sort((a, b) => b.changePct - a.changePct || a.symbol.localeCompare(b.symbol));
  const ranges = await candleRanges(rows.map((r) => r.symbol)).catch(() => new Map());
  const pos = new Map(
    rows.map((r) => [r.symbol, position52w(r.priceUsd, ranges.get(r.symbol))]),
  );
  const day = new Date().toISOString().slice(0, 10);
  return new Response(screenerCsv(rows, pos), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="mizaan-screener-${day}.csv"`,
      "cache-control": "no-store",
    },
  });
}
