import { ImageResponse } from "next/og";
import { formatMove, parseKeyNumber, sparkPoints } from "@/lib/og/key-number";

// Dynamic OG image. Terminal-Night canvas, capital-M mark (◆ signal vertex),
// editorial title. Brand system, not a stock photo. Title + kicker from query.
export const runtime = "edge";

export function GET(request: Request) {
  const url = new URL(request.url);
  const title = (url.searchParams.get("title") ?? "Signal over noise.").slice(0, 120);
  const kicker = url.searchParams.get("kicker") ?? "market intelligence";
  // Mizaan 2.0 (§7.4): a story's section colour for the kicker and a rule.
  const hueParam = url.searchParams.get("hue") ?? "";
  const hue = /^#[0-9a-f]{6}$/i.test(hueParam) ? hueParam : null;
  // v3 Phase 7A (seoV3): an optional stored market move + mini chart, passed
  // in by the story page; anything malformed draws no number at all.
  const key = parseKeyNumber(url.searchParams);
  const up = (key?.pct ?? 0) >= 0.005;
  const down = (key?.pct ?? 0) <= -0.005;
  const moveColor = up ? "#2fc48a" : down ? "#ff6a5c" : "#868d98";
  const asOf = key
    ? new Date(`${key.date}T12:00:00Z`).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })
    : "";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          // Satori rejects a colour mixed into the background shorthand (every
          // card rendered 0 bytes, found 2026-12-04): colour and glow are split.
          backgroundColor: "#0a0d12",
          backgroundImage: "radial-gradient(circle at 82% 2%, #16213a 0%, #0a0d12 60%)",
          padding: "72px",
          fontFamily: "serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          {/* capital-M mark with ◆ signal vertex */}
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none">
            <path
              d="M4.4 20 V5 L12 12.6 L19.6 5 V20"
              stroke="#eceef1"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect
              x="9.8"
              y="10.4"
              width="4.4"
              height="4.4"
              rx="0.5"
              transform="rotate(45 12 12.6)"
              fill="#e8a93b"
            />
          </svg>
          <div
            style={{
              display: "flex",
              color: "#eceef1",
              fontSize: 34,
              letterSpacing: 8,
              fontFamily: "serif",
              fontWeight: 600,
            }}
          >
            MIZAAN
          </div>
          <div
            style={{
              color: "#868d98",
              fontSize: 18,
              letterSpacing: 3,
              marginLeft: 4,
              fontFamily: "sans-serif",
              textTransform: "uppercase",
            }}
          >
            Intelligence
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {hue ? (
            <div
              style={{ display: "flex", width: 96, height: 6, backgroundColor: hue }}
            />
          ) : null}
          <div
            style={{
              color: hue ?? "#7fa6ff",
              fontSize: 22,
              letterSpacing: 1,
              fontFamily: "sans-serif",
              textTransform: "uppercase",
            }}
          >
            {kicker}
          </div>
          <div
            style={{
              color: "#eceef1",
              fontSize: 62,
              lineHeight: 1.08,
              maxWidth: 980,
              fontWeight: 600,
              letterSpacing: -1,
            }}
          >
            {title}
          </div>
        </div>
        {key ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 24,
              fontFamily: "sans-serif",
            }}
          >
            <div style={{ display: "flex", color: "#b4bac4", fontSize: 26 }}>
              {key.label}
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                color: moveColor,
                fontSize: 34,
                fontWeight: 600,
              }}
            >
              {/* Direction drawn as a shape: a text glyph would need a font
                  download at render time. Sign and colour carry it too. */}
              {up || down ? (
                <svg width="22" height="20" viewBox="0 0 22 20">
                  <polygon
                    points={up ? "11,1 21,19 1,19" : "1,1 21,1 11,19"}
                    fill={moveColor}
                  />
                </svg>
              ) : null}
              {formatMove(key.pct).replace(/^[▲▼–]\s/, "")}
            </div>
            {key.spark.length > 1 ? (
              <svg width="220" height="56" viewBox="0 0 220 56">
                <polyline
                  points={sparkPoints(key.spark, 220, 56, 4)}
                  fill="none"
                  stroke={moveColor}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ) : null}
            <div style={{ display: "flex", color: "#868d98", fontSize: 20 }}>
              as of {asOf}
            </div>
          </div>
        ) : (
          <div style={{ color: "#868d98", fontSize: 20, fontFamily: "sans-serif" }}>
            Global markets and finance news · Gulf edge · cited sources.
          </div>
        )}
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: {
        // OG cards change rarely; let CDNs cache them hard (§8 Cache-Control).
        "Cache-Control": "public, max-age=86400, s-maxage=86400, immutable",
      },
    },
  );
}
