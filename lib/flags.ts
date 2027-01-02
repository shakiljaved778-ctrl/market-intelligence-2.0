/**
 * Feature flags (pre-launch brief §1.6, 2026-11-27). New features ship OFF and
 * are switched on per environment, with no code change, by setting the
 * variable to "1" or "true" in Vercel (then redeploying, as for any variable).
 *
 * Read on the server only. Each variable is read with a literal name so the
 * value is also correct if a flag is ever read in a client bundle.
 */
import { REPO_SWITCHES } from "@/content/flags";

export type FlagName =
  | "deals"
  | "navV2"
  | "gccPegs"
  | "calendar"
  | "chartOfDay"
  | "globalV2"
  | "trustV3"
  | "dataV3"
  | "contentV3"
  | "analysisV3"
  | "videoV3"
  | "uxV3"
  | "layoutV3"
  | "homeV3"
  | "seoV3"
  | "distV3"
  | "m2Ws1"
  | "m2Ws2"
  | "m2Ws3"
  | "m2Ws4"
  | "m2Ws5"
  | "m2Ws6"
  | "m2Pro"
  | "m2Ask"
  | "m2Ws7"
  | "m2Accounts"
  | "m2Payments"
  | "m2Ws8"
  | "m2Analytics"
  | "frontPageV2"
  | "frontPageBriefs"
  | "financialLead"
  // Front page enhancement (Dec 2026, feat/front-page-enhancement): one
  // switch per workstream, all OFF until the owner approves each phase.
  | "m3Brand"
  | "m3Charts"
  | "m3Desks"
  | "m3Video"
  | "m3Funds"
  | "m3Sharia"
  // Upgrade brief (2 Jan 2027), Workstream A: front-page eligibility gate and
  // frontPageScore (lib/news/front-page.ts). OFF until the owner approves.
  | "frontPageGate";

function on(value: string | undefined): boolean {
  return value === "1" || value === "true";
}

/** For a flag the owner has switched on (on unless set to "0" or "false"). */
function onUnlessOff(value: string | undefined): boolean {
  return value !== "0" && value !== "false";
}

/** The Mizaan 2.0 settings, in rollout order (listed by /api/health). */
export const M2_FLAG_NAMES: readonly FlagName[] = [
  "m2Ws1",
  "m2Ws2",
  "m2Ws3",
  "m2Ws4",
  "m2Ws5",
  "m2Ws6",
  "m2Pro",
  "m2Ask",
  "m2Ws7",
  "m2Accounts",
  "m2Payments",
  "m2Ws8",
  "m2Analytics",
  "frontPageV2",
  "frontPageBriefs",
  "financialLead",
  "m3Brand",
  "m3Charts",
  "m3Desks",
  "m3Video",
  "m3Funds",
  "m3Sharia",
  "frontPageGate",
];

/** The Mizaan 2.0 settings this build has on. */
export function m2FlagsOn(): FlagName[] {
  return M2_FLAG_NAMES.filter((n) => flag(n));
}

export function flag(name: FlagName): boolean {
  // The repo switch file wins when it turns a setting on (content/flags.ts).
  // Test builds that check a setting both ways set
  // NEXT_PUBLIC_FLAGS_IGNORE_REPO=1 (never set it in production).
  if (process.env.NEXT_PUBLIC_FLAGS_IGNORE_REPO !== "1" && REPO_SWITCHES[name] === true)
    return true;
  switch (name) {
    case "deals":
      // Private Equity, Investment Banking and Venture Capital sections + /deals.
      // ON by default since 2026-11-28 (owner: "private equity, investment
      // banking, IPO and venture capital sections are missing"); "0" turns it off.
      return onUnlessOff(process.env.NEXT_PUBLIC_FLAG_DEALS);
    case "navV2":
      // Markets · Wire · Economy · Deals · Tech & AI · GCC · Sports · More.
      // ON by default since 2026-11-28 with Deals, so the sections are in the
      // header; "0" turns it off.
      return onUnlessOff(process.env.NEXT_PUBLIC_FLAG_NAV_V2);
    case "gccPegs":
      // GCC currency pegs reference card on /markets.
      return on(process.env.NEXT_PUBLIC_FLAG_GCC_PEGS);
    case "calendar":
      // Earnings and IPO calendar page (/calendar), from Finnhub.
      return on(process.env.NEXT_PUBLIC_FLAG_CALENDAR);
    case "chartOfDay":
      // "Chart of the Day" card at the top of /economy.
      return on(process.env.NEXT_PUBLIC_FLAG_CHART_OF_DAY);
    case "globalV2":
      // Global repositioning (owner brief, 2026-11-30): Markets Now panel and
      // the sticky market tape. ON unless "0" — a kill switch, since the work
      // reaches production only after the owner approves the merge.
      return onUnlessOff(process.env.NEXT_PUBLIC_FLAG_GLOBAL_V2);
    case "trustV3":
      // v3 Phase 1, data trust (owner brief, 3 Dec 2026): "ETF proxy" labels,
      // market-state labels, ticker dedupe, explained scores, durable
      // calendars and card bylines. OFF unless "1": v3 flags default off in
      // production until the owner approves.
      return on(process.env.NEXT_PUBLIC_FLAG_TRUST_V3);
    case "dataV3":
      // v3 Phase 2, more financial data: /markets/fx, /commodities, /rates,
      // /crypto, /gcc, the /data pages, quote-page header and screener
      // filters. OFF unless "1" until the owner approves.
      return on(process.env.NEXT_PUBLIC_FLAG_DATA_V3);
    case "contentV3":
      // v3 Phase 3, fresher and more relevant content: topics from the main
      // report with enforcement/energy rules (L4), sport kept out of the
      // regional quotas (L7). OFF unless "1" until the owner approves.
      return on(process.env.NEXT_PUBLIC_FLAG_CONTENT_V3);
    case "analysisV3":
      // v3 Phase 4, analysis engine: computed analysis panel on story pages
      // (confidence, key numbers, disagreements, what's next, how it was
      // made) and the briefings inline in Mizaan Edge. OFF unless "1".
      return on(process.env.NEXT_PUBLIC_FLAG_ANALYSIS_V3);
    case "videoV3":
      // v3 Phase 5, video: /videos rails, the homepage Watch rail and
      // official videos linked from stories. OFF unless "1".
      return on(process.env.NEXT_PUBLIC_FLAG_VIDEO_V3);
    case "uxV3":
      // v3 Phase 6, visitor experience: spoken price moves, WhatsApp/X/
      // LinkedIn sharing, a browser-only watchlist and the data pages in the
      // command palette. OFF unless "1".
      return on(process.env.NEXT_PUBLIC_FLAG_UX_V3);
    case "layoutV3":
      // v3 Phase 6 part B1, navigation: phone tab bar with Watchlist and
      // Video, the My Mizaan page (watchlist, its news, saved stories),
      // Markets/Data menus with descriptions, visible breadcrumbs and loading
      // placeholders. OFF unless "1". Builds on the uxV3 watchlist, so it
      // takes effect only when NEXT_PUBLIC_FLAG_UX_V3 is on too.
      return (
        on(process.env.NEXT_PUBLIC_FLAG_LAYOUT_V3) &&
        on(process.env.NEXT_PUBLIC_FLAG_UX_V3)
      );
    case "homeV3":
      // v3 Phase 6 part B2, homepage: markets bar with sparklines, market
      // state and the reader's watchlist first; a region switcher that
      // re-weights the homepage mix; a Comfortable/Compact density toggle.
      // OFF unless "1".
      return on(process.env.NEXT_PUBLIC_FLAG_HOME_V3);
    case "seoV3":
      // v3 Phase 7 part A, trust and SEO: "How this was made" on AI-written
      // summaries, the fuller methodology page, hreflang-ready alternates and
      // story share images with a key number and mini chart. OFF unless "1".
      return on(process.env.NEXT_PUBLIC_FLAG_SEO_V3);
    case "distV3":
      // v3 Phase 7 part B, distribution: the Morning email's markets table,
      // IndexNow pings for newly published stories (also needs INDEXNOW_KEY)
      // and corrections issued from the admin queue. OFF unless "1".
      return on(process.env.NEXT_PUBLIC_FLAG_DIST_V3);
    case "m2Ws1":
      // Mizaan 2.0 Workstream 1, live-defect fixes (audit of 10 Dec 2026):
      // banners and reaction chips with provider + time and a contradiction
      // hold, reader-facing empty states, dates with the year, labels and
      // tickers that need an entity match, the AI-text validator. OFF unless
      // "1"; unset it and redeploy to roll back (docs/mizaan2/CHANGELOG.md).
      return on(process.env.NEXT_PUBLIC_FLAG_M2_WS1);
    case "m2Ws2":
      // Mizaan 2.0 Workstream 2, editorial engine: materiality score and its
      // gates (top stories, lead, breaking), GCC aliases, same-event merge,
      // claim checks on AI text and story tiers. OFF unless "1"; unset and
      // redeploy to roll back (docs/mizaan2/CHANGELOG.md).
      return on(process.env.NEXT_PUBLIC_FLAG_M2_WS2);
    case "m2Ws3":
      // Mizaan 2.0 Workstream 3, data truth layer: every Markets tab filled
      // from the existing providers (labelled ETF proxies, FRED rates and
      // VIX, the GCC pegs, CoinGecko's top 10), the GCC provider interface
      // and the price-history backfill that no longer stalls. OFF unless
      // "1"; unset it and redeploy to roll back (docs/mizaan2/CHANGELOG.md).
      return on(process.env.NEXT_PUBLIC_FLAG_M2_WS3);
    case "m2Ws4":
      // Mizaan 2.0 Workstream 4, imagery: a price chart for market and company
      // stories, then matched photos, then any stored photo (section art only
      // when none is stored, owner request 2026-12-16);
      // alt text on every image; 16:9 / 4:3 / 1:1 crops; section-coloured share
      // cards and large image previews. OFF unless "1"; unset and redeploy to
      // roll back (docs/mizaan2/CHANGELOG.md).
      return on(process.env.NEXT_PUBLIC_FLAG_M2_WS4);
    case "m2Ws5":
      // Mizaan 2.0 Workstream 5, analytical depth: quote pages with key
      // statistics, five years of SEC-filed financials, peers, coverage and a
      // computed "What moved it"; the nightly SEC facts refresh. OFF unless
      // "1"; unset and redeploy to roll back (docs/mizaan2/CHANGELOG.md).
      return on(process.env.NEXT_PUBLIC_FLAG_M2_WS5);
    case "m2Ws6":
      // Mizaan 2.0 Workstream 6, design system (current look kept): the
      // homepage in the master prompt's order, a time and source count on
      // every card, AA contrast for small notes, underlined in-text links.
      // OFF unless "1"; unset and redeploy to roll back.
      return on(process.env.NEXT_PUBLIC_FLAG_M2_WS6);
    case "m2Pro":
      // Mizaan 2.0 §9.1: the proposed "Mizaan Pro" theme (neutral greys,
      // serif headlines, the 32/24/18 · 17 · 13 type scale), for the owner's
      // approval. OFF unless "1"; the current theme stays the default.
      return on(process.env.NEXT_PUBLIC_FLAG_M2_PRO);
    case "m2Ask":
      // Mizaan 2.0 §8.4 "Ask Mizaan", UI only (owner decision): questions are
      // answered with matching Mizaan stories, cited; advice is refused; no
      // model is called. OFF unless "1"; a model answer needs the owner's
      // approval of design and cost.
      return on(process.env.NEXT_PUBLIC_FLAG_M2_ASK);
    case "m2Ws7":
      // Mizaan 2.0 Workstream 7, monetisation hooks: plans and entitlements,
      // the paywall, /pricing, ad and sponsor slots (placeholders only, see
      // NEXT_PUBLIC_ADS_MODE), first-party analytics events with a consent
      // banner. OFF unless "1" until launch.
      return on(process.env.NEXT_PUBLIC_FLAG_M2_WS7);
    case "m2Accounts":
      // Mizaan 2.0 §10.1–10.2, accounts: sign-in by emailed link (and Google
      // when its client is configured), profile and newsletter preferences,
      // saved watchlists and email alerts. OFF unless "1" until launch.
      return on(process.env.NEXT_PUBLIC_FLAG_M2_ACCOUNTS);
    case "m2Payments":
      // Mizaan 2.0 §10.4, payments: Subscribe on /pricing, checkout through
      // MyFatoorah (QAR/GCC cards) or Stripe, plan set by their confirmation.
      // Needs m2Accounts, a price the owner set and an approved provider's
      // keys. OFF unless "1" until launch.
      return on(process.env.NEXT_PUBLIC_FLAG_M2_PAYMENTS);
    case "m2Ws8":
      // Mizaan 2.0 Workstream 8, reliability: email the owner when any
      // scheduled job's last good run is older than twice its schedule (and
      // once more when all are back). OFF unless "1".
      return on(process.env.NEXT_PUBLIC_FLAG_M2_WS8);
    case "m2Analytics":
      // Mizaan 2.0 §10.7 on its own (owner decision, 2026-12-11: traffic
      // first, no Pro yet): the consent banner and first-party usage counts,
      // without the plans, paywall or ad slots of WS7. WS7 still includes
      // them. OFF unless "1".
      return (
        on(process.env.NEXT_PUBLIC_FLAG_M2_ANALYTICS) ||
        on(process.env.NEXT_PUBLIC_FLAG_M2_WS7) ||
        (process.env.NEXT_PUBLIC_FLAGS_IGNORE_REPO !== "1" &&
          REPO_SWITCHES.m2Ws7 === true)
      );
    case "frontPageV2":
      // Front page v2 (feat/front-page-v2, FRONTPAGE_V2.md): the Lead Stack
      // homepage. OFF unless "1" or switched on in content/flags.ts.
      return on(process.env.NEXT_PUBLIC_FRONTPAGE_V2);
    case "frontPageBriefs":
      // Front page v2 Phase 2: Mizaan Briefs + "5 Things" built in the cluster
      // job. OFF unless "1" or switched on in content/flags.ts.
      return on(process.env.NEXT_PUBLIC_FRONTPAGE_BRIEFS);
    case "financialLead":
      // Financial lead rule (owner, 2026-12-17; lib/ranking/financial-lead.ts):
      // the homepage opens with the most impactful global financial news.
      // OFF unless "1" or switched on in content/flags.ts.
      return on(process.env.NEXT_PUBLIC_FLAG_FINANCIAL_LEAD);
    // Front page enhancement (Dec 2026). Each OFF unless "1" or switched on in
    // content/flags.ts; with all six off the site is unchanged.
    case "m3Brand":
      // Workstream A: clean ticker (no provider names), larger wordmark,
      // headline and sub-headline sizes, sub-headline chain.
      return on(process.env.NEXT_PUBLIC_FLAG_M3_BRAND);
    case "m3Charts":
      // Workstream B: market board, sector and world bars, Market wrap card.
      return on(process.env.NEXT_PUBLIC_FLAG_M3_CHARTS);
    case "m3Desks":
      // Workstream C: homepage order, Editor's Picks, Tech & AI desk.
      return on(process.env.NEXT_PUBLIC_FLAG_M3_DESKS);
    case "m3Video":
      // Workstream C: three homepage video slots.
      return on(process.env.NEXT_PUBLIC_FLAG_M3_VIDEO);
    case "m3Funds":
      // Workstream D: ETF desk, futures and options strip.
      return on(process.env.NEXT_PUBLIC_FLAG_M3_FUNDS);
    case "m3Sharia":
      // Workstream E: Sharia-compliant finance block.
      return on(process.env.NEXT_PUBLIC_FLAG_M3_SHARIA);
    case "frontPageGate":
      // Upgrade brief A3–A5: Top stories pass the front-page gate and are
      // ordered by frontPageScore; fewer stories rather than a lower bar.
      return on(process.env.NEXT_PUBLIC_FLAG_FRONT_PAGE_GATE);
  }
}
