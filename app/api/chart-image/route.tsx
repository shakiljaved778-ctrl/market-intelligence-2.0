import { ImageResponse } from "next/og";
import { instrumentBySymbol } from "@/content/instruments";
import { sectionMeta } from "@/lib/curation/section";
import { flag } from "@/lib/flags";
import { getSeries } from "@/lib/market/service";
import { sourceLabel } from "@/lib/market/provenance";
import { chartGeometry } from "@/lib/og/chart-image";

/**
 * Story chart image (Mizaan 2.0 §7.1, NEXT_PUBLIC_FLAG_M2_WS4): an
 * instrument's stored daily closes over six months, the story's date marked,
 * in the section colour, with the Mizaan wordmark and the data's source.
 * Reads stored values only (cache → Postgres; never a vendor). 1200 × 675;
 * everything that matters sits in the centre 900 px, so a 4:3 card crop keeps
 * it. Nothing stored → 404 (the card keeps its drawn cover underneath).
 */
export const runtime = "nodejs";

const W = 1200;
const H = 675;

export async function GET(request: Request) {
  if (!flag("m2Ws4")) return new Response("Not found", { status: 404 });
  const url = new URL(request.url);
  const symbol = (url.searchParams.get("symbol") ?? "").toUpperCase();
  if (!/^[A-Z0-9.\-]{1,12}$/.test(symbol))
    return new Response("Bad symbol", { status: 400 });
  const event = url.searchParams.get("event");
  const hue = sectionMeta(url.searchParams.get("section") ?? "markets").hue;

  const series = await getSeries(symbol, "6M");
  const candles = series.value ?? [];
  const geo = chartGeometry(candles, event, { x0: 170, x1: 1030, y0: 150, y1: 540 });
  if (!geo) return new Response("No stored history", { status: 404 });
  const name = instrumentBySymbol(symbol)?.name ?? symbol;
  const source = series.demo
    ? "Demo data — not market data"
    : sourceLabel(series.source ?? "stored");

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          backgroundColor: "#0b0a09",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 170,
            top: 56,
            display: "flex",
            flexDirection: "column",
            gap: 6,
          }}
        >
          <div
            style={{ display: "flex", color: "#eceef1", fontSize: 40, fontWeight: 700 }}
          >
            {`${name} (${symbol})`}
          </div>
          <div style={{ display: "flex", color: "#a39e97", fontSize: 22 }}>
            {`Daily closes, six months · ${geo.lastLabel}`}
          </div>
        </div>
        <svg
          width={W}
          height={H}
          viewBox={`0 0 ${W} ${H}`}
          style={{ position: "absolute", left: 0, top: 0 }}
        >
          <path d={geo.area} fill={hue} fillOpacity={0.14} />
          <polyline
            points={geo.line}
            fill="none"
            stroke={hue}
            strokeWidth={4}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {geo.marker ? (
            <g>
              <line
                x1={geo.marker.x}
                x2={geo.marker.x}
                y1={150}
                y2={540}
                stroke="#eceef1"
                strokeOpacity={0.5}
                strokeWidth={2}
                strokeDasharray="6 6"
              />
              <circle cx={geo.marker.x} cy={geo.marker.y} r={9} fill="#eceef1" />
            </g>
          ) : null}
        </svg>
        {geo.marker ? (
          <div
            style={{
              position: "absolute",
              left: Math.min(geo.marker.x + 14, 860),
              top: 552,
              display: "flex",
              color: "#eceef1",
              fontSize: 20,
            }}
          >
            {`Story: ${geo.marker.label}`}
          </div>
        ) : null}
        <div
          style={{
            position: "absolute",
            left: 170,
            bottom: 40,
            display: "flex",
            alignItems: "baseline",
            gap: 14,
          }}
        >
          <div
            style={{
              display: "flex",
              color: "#eceef1",
              fontSize: 24,
              letterSpacing: 6,
              fontWeight: 700,
            }}
          >
            MIZAAN
          </div>
          <div style={{ display: "flex", color: "#a39e97", fontSize: 18 }}>
            {`Source: ${source}`}
          </div>
        </div>
      </div>
    ),
    {
      width: W,
      height: H,
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    },
  );
}
