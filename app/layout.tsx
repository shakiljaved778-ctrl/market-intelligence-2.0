import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Suspense } from "react";
import "./globals.css";
import { inter, jetbrainsMono, newsreader, plexArabic } from "./fonts";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { BOARD_HEIGHT_CLASS, IndexBoard } from "@/components/market/IndexBoard";
import { DataDelayedBanner } from "@/components/layout/DataDelayedBanner";
import { TickerTape } from "@/components/market/TickerTape";
import { Skeleton } from "@/components/ui/States";
import { SectionNav } from "@/components/layout/SectionNav";
import { MobileTabBar } from "@/components/layout/MobileTabBar";
import { getDisplayCurrency } from "@/lib/currency/server";
import { getThemePref, getColorblind, getCompact } from "@/lib/theme/server";
import { SITE_URL } from "@/lib/site";
import { siteLd } from "@/lib/seo";
import { SITE } from "@/content/site.config";
import { isDemoMode } from "@/lib/demo/mode";
import { flag } from "@/lib/flags";
import { NOADS_COOKIE } from "@/lib/account/tokens";
import { AdSlot } from "@/components/monetise/AdSlot";
import { Analytics } from "@/components/monetise/Analytics";

const siteUrl = SITE_URL;

// Never let a bad value crash the build (metadataBase is optional).
function safeUrl(value: string): URL | undefined {
  try {
    return new URL(value);
  } catch {
    return undefined;
  }
}

export const metadata: Metadata = {
  metadataBase: safeUrl(siteUrl),
  title: {
    default: SITE.title,
    template: `%s | ${SITE.shortName}`,
  },
  // Copy lives in content/site.config.ts and must only claim what the site
  // delivers: ranked news from cited sources, and source-stamped market data.
  description: SITE.description,
  applicationName: SITE.name,
  openGraph: {
    type: "website",
    siteName: SITE.name,
    title: SITE.name,
    description: SITE.socialDescription,
    images: [{ url: "/api/og", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE.name,
    description: SITE.socialDescription,
    images: ["/api/og"],
  },
  alternates: { types: { "application/rss+xml": `${siteUrl}/feed.xml` } },
  // Mizaan 2.0 (§7.4): search engines may show large image previews
  // (Google Discover needs this). Pages that set robots themselves keep theirs.
  ...(flag("m2Ws4")
    ? { robots: { index: true, follow: true, "max-image-preview": "large" as const } }
    : {}),
};

/**
 * Page render time limit (seconds). A page read gets 3 s, plus one 6 s retry
 * on a cold or dropped database connection (lib/db/client.ts dbRead); this
 * leaves headroom so a slow wake-up never turns into a timeout error.
 */
export const maxDuration = 30;

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#0a0d12" },
    { media: "(prefers-color-scheme: light)", color: "#f6f1e9" },
  ],
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const [currency, themePref, colorblind, compact, noAds] = await Promise.all([
    getDisplayCurrency(),
    getThemePref(),
    getColorblind(),
    getCompact(),
    flag("m2Accounts")
      ? cookies().then((c) => c.get(NOADS_COOKIE)?.value === "1")
      : Promise.resolve(false),
  ]);
  // "system" sets no data-theme attribute, so CSS resolves via prefers-color-scheme.
  const dataTheme = themePref === "system" ? undefined : themePref;
  const stickyTape = flag("globalV2");

  // Organization + WebSite JSON-LD (§6 SEO), built from our own constants.
  const jsonLd = siteLd();

  // v3 Phase 6 B1 (layoutV3): the tape's height is reserved while it streams
  // in (35px, measured), so its arrival no longer pushes the page down.
  const tapeFallback = flag("layoutV3") ? (
    <div
      aria-hidden
      className="border-hairline bg-surface/80 h-[35px] border-b px-4 py-2.5"
    >
      <Skeleton className="h-3.5 w-full max-w-[720px]" />
    </div>
  ) : null;
  return (
    <html
      lang="en"
      data-theme={dataTheme}
      data-cb={colorblind ? "1" : undefined}
      data-density={compact ? "compact" : undefined}
      // Mizaan 2.0 Workstream 6: design-system fixes and the proposed Pro theme.
      data-m2={flag("m2Ws6") ? "6" : undefined}
      data-pro={flag("m2Pro") ? "1" : undefined}
      data-m3={flag("m3Brand") ? "1" : undefined}
      // Mizaan 2.0 §10.5: a paid plan's no-ads hint hides every ad slot.
      data-noads={flag("m2Accounts") && noAds ? "1" : undefined}
      className={`${inter.variable} ${jetbrainsMono.variable} ${newsreader.variable} ${plexArabic.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-dvh">
        {/* Mizaan 2.0 (§10.7): first-party counts, only after consent. */}
        {flag("m2Analytics") ? <Analytics /> : null}
        <script
          type="application/ld+json"
          // JSON-LD is static, computed above from our own constants.
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <a
          href="#main"
          className="focus:bg-raised focus:text-text-hi sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:rounded-[6px] focus:px-3 focus:py-2"
        >
          Skip to content
        </a>
        {isDemoMode() ? (
          <p
            role="note"
            className="bg-surface-2 text-ink-2 border-hairline border-b px-4 py-1.5 text-center text-[12px]"
          >
            Demo mode — figures and stories on this page are sample data, not market
            data.
          </p>
        ) : null}
        {/* Global repositioning §4.1: the market tape sticks under the header
            on every page (globalV2 kill switch); otherwise it scrolls away. */}
        {stickyTape ? (
          <div className="bg-bg sticky top-0 z-40">
            <Header currency={currency} themePref={themePref} />
            <Suspense fallback={tapeFallback}>
              <TickerTape />
            </Suspense>
          </div>
        ) : (
          <Header currency={currency} themePref={themePref} />
        )}
        {/* The section bar (global repositioning §7.2) scrolls away, so the
            phone keeps its screen for the story. */}
        {stickyTape ? <SectionNav /> : null}
        {/* Index board: major indices (via their ETF trackers), yield, oil,
            Bitcoin, EUR/USD. Streams in; the fallback reserves its height. */}
        {flag("m3Charts") ? (
          // Front page enhancement (m3Charts): hidden by CSS on the homepage,
          // where the market board replaces it (body:has([data-m3-board])).
          <div data-index-board="1">
            <Suspense
              fallback={
                <div
                  aria-hidden
                  className={`border-hairline bg-surface-2 border-b ${BOARD_HEIGHT_CLASS}`}
                />
              }
            >
              <IndexBoard />
            </Suspense>
          </div>
        ) : (
          <Suspense
            fallback={
              <div
                aria-hidden
                className={`border-hairline bg-surface-2 border-b ${BOARD_HEIGHT_CLASS}`}
              />
            }
          >
            <IndexBoard />
          </Suspense>
        )}
        {/* The tape reads stored prices; it streams in after the page shell so
            a slow read can never hold the whole page. */}
        {stickyTape ? null : (
          <Suspense fallback={tapeFallback}>
            <TickerTape />
          </Suspense>
        )}
        {/* Mizaan 2.0 (§10.5): header leaderboard (placeholders in staging only). */}
        {flag("m2Ws7") ? (
          <div className="mx-auto w-full max-w-[var(--maxw)] px-4">
            <AdSlot id="header-leaderboard" />
          </div>
        ) : null}
        {/* Admits a stalled pipeline (lib/health.ts); absent when data is fresh. */}
        <Suspense fallback={null}>
          <DataDelayedBanner />
        </Suspense>
        <main id="main" className="mx-auto max-w-[1320px] px-4 pb-20 lg:pb-0">
          {children}
        </main>
        <Footer colorblind={colorblind} compact={compact} />
        <MobileTabBar />
      </body>
    </html>
  );
}
