import { ImageResponse } from "next/og";
import { buildRow } from "@/lib/market/markets-now";
import { itemsByKey, readMarketsNowInputs } from "@/lib/market/markets-now-read";

/**
 * Daily market snapshot card (global repositioning §8.3): a social image of
 * the stored values for the main benchmarks, each with its change, and the
 * Doha time of the newest one. Rows with no current value are left out; with
 * none at all the card says so. Node runtime: it reads the database.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const KEYS = ["SPY", "QQQ", "EWU", "EWJ", "BRENT", "GLD", "EURUSD", "US10Y", "BTC"];

const TIME = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Qatar",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export async function GET() {
  const items = itemsByKey(KEYS);
  const now = Date.now();
  let rows: ReturnType<typeof buildRow>[] = [];
  try {
    const inputs = await readMarketsNowInputs(items);
    rows = items
      .map((i) => buildRow(i, inputs, "USD", now))
      .filter((r) => r.value !== null && !r.demo);
  } catch (err) {
    console.error("[og/markets] read failed:", err);
  }
  const newest = rows
    .map((r) => (r.asOf ? Date.parse(r.asOf) : NaN))
    .filter(Number.isFinite)
    .sort((a, b) => b - a)[0];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#0a0d12",
          padding: "56px 64px",
          fontFamily: "sans-serif",
          color: "#eceef1",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
          }}
        >
          <div style={{ fontSize: 40, fontWeight: 700, fontFamily: "serif" }}>
            Markets snapshot
          </div>
          <div style={{ fontSize: 20, color: "#868d98" }}>
            {newest ? `${TIME.format(new Date(newest))} Doha` : "Mizaan Intelligence"}
          </div>
        </div>
        <div
          style={{ display: "flex", flexDirection: "column", marginTop: 36, gap: 14 }}
        >
          {rows.length === 0 ? (
            <div style={{ fontSize: 28, color: "#868d98" }}>
              No current market values are stored.
            </div>
          ) : (
            rows.slice(0, 8).map((r) => {
              const pct = r.changePct ?? 0;
              const up = pct > 0.004;
              const down = pct < -0.004;
              return (
                <div
                  key={r.key}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: 28,
                    borderBottom: "1px solid #1d2430",
                    paddingBottom: 10,
                  }}
                >
                  <div style={{ display: "flex", gap: 12 }}>
                    <span>{r.label}</span>
                    {r.via ? (
                      <span style={{ color: "#868d98", fontSize: 20 }}>{r.via}</span>
                    ) : null}
                  </div>
                  <div style={{ display: "flex", gap: 28 }}>
                    <span>{r.value}</span>
                    <span
                      style={{
                        color: up ? "#3fb27f" : down ? "#e5484d" : "#868d98",
                        width: 170,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "flex-end",
                        gap: 8,
                      }}
                    >
                      {up || down ? (
                        <svg width="16" height="14" viewBox="0 0 16 14">
                          <path
                            d={up ? "M8 0 L16 14 L0 14 Z" : "M0 0 L16 0 L8 14 Z"}
                            fill={up ? "#3fb27f" : "#e5484d"}
                          />
                        </svg>
                      ) : null}
                      {r.changePct === null
                        ? "—"
                        : `${up ? "+" : down ? "−" : ""}${Math.abs(pct).toFixed(2)}%`}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
        <div
          style={{ marginTop: "auto", fontSize: 18, color: "#868d98", display: "flex" }}
        >
          mizaan.tech · Stored values with source and time on the site · Funds marked
          &quot;via&quot; are not index levels · Not investment advice
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: { "Cache-Control": "public, max-age=900, s-maxage=900" },
    },
  );
}
