"use client";
import { track } from "@/lib/analytics/events";

import { flag } from "@/lib/flags";

import { useEffect, useRef, useState } from "react";
import type { IChartApi } from "lightweight-charts";
import type { Range } from "@/lib/providers/types";

const RANGES: Range[] = ["1D", "5D", "1M", "6M", "YTD", "1Y", "5Y"];

interface CandlePoint {
  t: string;
  c: number;
}

/**
 * Price chart (§13) using TradingView Lightweight Charts. Fetches the STORED
 * series from our API (never a vendor, never a generated line), prints the
 * series' source beneath the chart, switches ranges, and colours the area by
 * overall direction. A range with nothing stored shows an empty state. Respects prefers-reduced-motion implicitly (no entrance
 * animation is used).
 */
export function PriceChart({
  symbol,
  ranges,
}: {
  symbol: string;
  /**
   * Mizaan 2.0 (§6.6): the ranges with stored data (lib/market/ranges.ts).
   * Absent: every range is offered, as before.
   */
  ranges?: readonly Range[];
}) {
  const offered = ranges ?? RANGES;
  const containerRef = useRef<HTMLDivElement>(null);
  const [range, setRange] = useState<Range>(
    offered.includes("1M") ? "1M" : (offered[0] ?? "1M"),
  );
  const [loading, setLoading] = useState(true);
  const [empty, setEmpty] = useState(false);
  const [stamp, setStamp] = useState<string | null>(null);

  const nothingStored = offered.length === 0;
  useEffect(() => {
    // No stored range (m2 §6.6): nothing to fetch or draw.
    if (nothingStored) return;
    let disposed = false;
    let chart: IChartApi | null = null;

    async function draw() {
      setLoading(true);
      setEmpty(false);
      setStamp(null);
      const [{ createChart, ColorType }, res] = await Promise.all([
        import("lightweight-charts"),
        fetch(
          `/api/market/candles?symbol=${encodeURIComponent(symbol)}&range=${range}`,
        ),
      ]);
      if (disposed || !containerRef.current) return;

      if (flag("m2Ws1") && !res.ok) throw new Error(`candles HTTP ${res.status}`);
      const data = (await res.json()) as {
        candles: CandlePoint[];
        stamp?: string | null;
      };
      const points = data.candles.map((c) => ({
        time: Math.floor(new Date(c.t).getTime() / 1000) as never,
        value: c.c,
      }));
      if (points.length === 0) {
        setEmpty(true);
        setLoading(false);
        return;
      }

      const css = getComputedStyle(document.documentElement);
      const rise = (points.at(-1)?.value ?? 0) >= (points[0]?.value ?? 0);
      const line = css.getPropertyValue(rise ? "--gain" : "--loss").trim() || "#2BB673";
      const textLow = css.getPropertyValue("--text-low").trim() || "#6B7280";
      const lineColor = css.getPropertyValue("--line").trim() || "#2A2F36";

      containerRef.current.innerHTML = "";
      chart = createChart(containerRef.current, {
        layout: {
          background: { type: ColorType.Solid, color: "transparent" },
          textColor: textLow,
          fontFamily: "var(--font-mono)",
          attributionLogo: false,
        },
        grid: {
          vertLines: { visible: false },
          horzLines: { color: lineColor },
        },
        rightPriceScale: { borderColor: lineColor },
        timeScale: {
          borderColor: lineColor,
          timeVisible: range === "1D" || range === "5D",
        },
        // A fixed, valid locale for axis labels: the library otherwise reads the
        // browser's language tag, which some environments report in a form that
        // Intl rejects.
        localization: { locale: "en-GB" },
        height: 320,
        autoSize: true,
        handleScroll: false,
        handleScale: false,
      });
      const series = chart.addAreaSeries({
        lineColor: line,
        topColor: `${line}44`,
        bottomColor: `${line}05`,
        lineWidth: 2,
        priceLineVisible: false,
      });
      series.setData(points);
      // Spread the range's bars across the full width (the default bar spacing
      // squeezed a month of daily closes into the right-hand fifth).
      chart.timeScale().fitContent();
      setStamp(data.stamp ?? null);
      setLoading(false);
    }

    // Mizaan 2.0 (#15): a failed request must not leave "Loading…" on screen.
    if (flag("m2Ws1"))
      draw().catch((err: unknown) => {
        console.error("[chart] candles failed:", err);
        if (disposed) return;
        setEmpty(true);
        setLoading(false);
      });
    else void draw();
    return () => {
      disposed = true;
      chart?.remove();
    };
  }, [symbol, range, nothingStored]);

  if (nothingStored)
    return (
      <p className="text-text-mid flex h-[320px] items-center justify-center px-6 text-center text-[13px]">
        Price history for this instrument is coming soon.
      </p>
    );

  return (
    <div>
      <div role="group" aria-label="Chart range" className="mb-3 flex flex-wrap gap-1">
        {offered.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => {
              setRange(r);
              track("chart_range_change", { range: r });
            }}
            aria-pressed={r === range}
            className={`tnum rounded-[6px] px-2.5 py-1 text-[13px] transition-colors ${
              r === range
                ? "bg-raised text-text-hi"
                : "text-text-mid hover:text-text-hi"
            }`}
          >
            {r}
          </button>
        ))}
      </div>
      <div className="relative">
        <div ref={containerRef} className="h-[320px] w-full" />
        {loading ? (
          <p className="text-text-low absolute top-2 left-0 text-[12px]">Loading…</p>
        ) : null}
        {empty ? (
          <p className="text-text-mid absolute inset-0 flex items-center justify-center px-6 text-center text-[13px]">
            {flag("m2Ws1")
              ? "Price history for this range is coming soon."
              : "No price history is stored for this range."}
          </p>
        ) : null}
      </div>
      {stamp ? <p className="text-text-low mt-2 text-[11px]">{stamp}</p> : null}
    </div>
  );
}
