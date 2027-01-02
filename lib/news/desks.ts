/**
 * Front page enhancement, Phase 3 (m3Desks): the homepage's editorial rules,
 * deterministic and model-free. PURE — no I/O.
 *
 *  - which stories the Live wire may carry (finance, economy, deals, energy,
 *    crypto, technology);
 *  - what makes a finance story "substantive" (a company, a figure, a policy
 *    decision or a market move);
 *  - routine notices kept out of Trending, Wall Street and Editor's Picks;
 *  - a mover linked to a story only when the story names the company;
 *  - Editor's Picks (four, one per desk where possible) and Tech & AI.
 */
import { instrumentBySymbol } from "@/content/instruments";
import { keptOutOfTopStories } from "@/content/top-stories";
import { isGccRegion } from "@/lib/curation/region";
import type { WireCluster } from "@/lib/news/read";
import { shortCompanyName } from "@/lib/news/subheadline";

const text = (c: WireCluster) => `${c.sourceTitle ?? c.title} ${c.dek ?? ""}`;

/* ------------------------------------------------------------------ */
/* 6.1 Live wire                                                       */
/* ------------------------------------------------------------------ */

const LIVE_SECTIONS = new Set([
  "markets",
  "economy",
  "crypto",
  "realestate",
  "technology",
  "privateequity",
  "ibanking",
  "venture",
]);
const ENERGY =
  /\b(oil|brent|wti|opec\+?|crude|natural gas|lng|gasoline|refiner\w*|energy prices?)\b/i;

/** The Live wire carries finance, economy, deals, energy, crypto and technology. */
export function liveWireAllowed(c: WireCluster): boolean {
  if (LIVE_SECTIONS.has(c.section)) return true;
  return (c.topics ?? []).includes("energy") || ENERGY.test(c.sourceTitle ?? c.title);
}

/* ------------------------------------------------------------------ */
/* 6.4 Story quality                                                   */
/* ------------------------------------------------------------------ */

const FIGURE =
  /(\d[\d,.]*\s?(%|percent\b|per cent\b|bps?\b|basis points?\b|bn\b|billion\b|million\b|mn\b|trillion\b|tn\b))|([$€£¥]\s?\d)|(\b(qr|sar|aed|usd|eur)\s?\d)/i;
const POLICY =
  /\b(rates?|rate (cut|hike|decision)|cuts?|hikes?|interest rates?|policy|budget|tariffs?|sanctions?|regulat\w+|ban(s|ned)?|approv\w+|law|bill|stimulus|tax(es)?|inflation target|guidance)\b/i;

/** A homepage finance story carries a company, a figure, a policy decision or a market move. */
export function hasSubstance(c: WireCluster): boolean {
  const t = text(c);
  if ((c.tickers ?? []).length > 0) return true;
  if (FIGURE.test(t)) return true;
  if (POLICY.test(c.sourceTitle ?? c.title)) return true;
  if ((c.importance?.maxMovePct ?? 0) >= 1) return true;
  return false;
}

const ROUTINE =
  /\b(auction results?|full auction|underwriting auction|auction for .{0,40}government securities|cut-?off (yield|price)|money market operations?|repo (operation|auction)|reverse repo|liquidity (operation|adjustment)|variable rate (repo|reverse repo)|t-?bills? auction|treasury bills? auction|letters? from|exchange .{0,30}letters|speech by|remarks by|minutes of|weekly (bulletin|report)|press release no|notification|circular|directions? (under|to)|dates for \d{4}|meeting (dates|schedule|calendar)|calendar for \d{4}|cease and desist|settled charges|penalty of|(updated|weekly|monthly|quarterly) .{0,40}statistics|statistical (release|bulletin))\b/i;
/** An enforcement action; routine unless it states a sum of $10 million or more. */
const ENFORCEMENT =
  /\b(charges?|charged|settles?|settlement|fined?|penalt(y|ies)|sanctions? .{0,20}(firm|adviser|broker)|bars?|suspends?)\b.{0,60}\b(violations?|fraud|misconduct|reporting|disclosure|adviser|broker)\b|\b(sec|finra|fca|cftc) (charges|fines|bars|settles)\b|\b(takes?|announces?|issues?) (an? )?(enforcement )?actions? against\b|\b(termination of )?enforcement actions?\b|\bprohibition orders?\b/i;
const SMALL_PLACEMENT = /\bprivate placement\b/i;

function statedUsdMillions(t: string): number | null {
  const m = /\$\s?(\d[\d,.]*)\s?(million|mn|m|billion|bn|b)\b/i.exec(t);
  if (!m) return null;
  const n = Number(m[1]!.replace(/,/g, ""));
  if (!Number.isFinite(n)) return null;
  return /^b/i.test(m[2]!) ? n * 1000 : n;
}

/**
 * Routine notices (auction results, money-market operations, small
 * enforcement orders, private placements under $25 million) stay on the wire
 * and in their sections, but out of Trending, Wall Street and Editor's Picks.
 */
export function isRoutine(c: WireCluster): boolean {
  const head = c.sourceTitle ?? c.title;
  if (ROUTINE.test(head)) return true;
  if (ENFORCEMENT.test(head)) {
    const usd = statedUsdMillions(text(c));
    return usd === null || usd < 10;
  }
  if (SMALL_PLACEMENT.test(head)) {
    const usd = statedUsdMillions(text(c));
    return usd === null || usd < 25;
  }
  return false;
}

/** True when the headline or summary names the company (its ticker or its name). */
export function namesCompany(c: WireCluster, symbol: string): boolean {
  const t = text(c);
  const sym = symbol.toUpperCase();
  if (new RegExp(`(?<![A-Za-z])\\$?${sym}(?![A-Za-z])`).test(t)) return true;
  const inst = instrumentBySymbol(sym);
  if (!inst) return false;
  const name = shortCompanyName(inst.name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return name.length >= 3 && new RegExp(`\\b${name}\\b`, "i").test(t);
}

/** Mover → story links, kept only where the story names that company. */
export function namedMoverStories(
  links: ReadonlyMap<string, WireCluster>,
): Map<string, WireCluster> {
  const out = new Map<string, WireCluster>();
  for (const [sym, c] of links) if (namesCompany(c, sym)) out.set(sym, c);
  return out;
}

/* ------------------------------------------------------------------ */
/* 6.2 Editor's Picks                                                  */
/* ------------------------------------------------------------------ */

export type PickDesk = "macro" | "deals" | "gulf" | "tech";
export const PICK_COUNT = 4;
export const PICKS_MAX_AGE_HOURS = 48;

const MACRO =
  /\b(central bank|fed(eral reserve)?|ecb|boe|boj|pboc|rbi|sama|cbuae|rates?|inflation|cpi|gdp|jobs|payrolls|unemployment|recession|bond yields?|treasur(y|ies)|budget|fiscal|tariffs?|trade)\b/i;
const DEALS =
  /\b(ipo|listing|lists? on|debut|acquir\w+|acquisition|merger|merge|takeover|buyout|stake|funding round|raises? \$|series [a-f]\b|private equity|venture|deal)\b/i;
const AI_CHIPS =
  /\b(a\.?i\.?|artificial intelligence|genai|generative|llms?|language models?|openai|anthropic|nvidia|chips?|semiconductors?|gpus?|tsmc|asml|data cent(er|re)s?|export controls?)\b/i;

export function pickDesk(c: WireCluster): PickDesk | null {
  const head = c.sourceTitle ?? c.title;
  if (c.region && isGccRegion(c.region)) return "gulf";
  if (c.section === "technology" || AI_CHIPS.test(head)) return "tech";
  if (["privateequity", "ibanking", "venture"].includes(c.section) || DEALS.test(head))
    return "deals";
  if (c.section === "economy" || MACRO.test(head)) return "macro";
  return null;
}

export interface EditorsPin {
  slug: string;
  /** ISO time the pin expires. */
  until: string;
}

export interface EditorsPick {
  cluster: WireCluster;
  desk: PickDesk | null;
  pinned: boolean;
}

/**
 * The four most important stories not already on the page, aiming for one
 * each from global macro, deals and IPOs, the Gulf and technology; current
 * pins (content/editors-picks.yaml) come first. `score` is the existing
 * materiality score. Never a routine notice; finance stories need substance.
 */
export function editorsPicks(
  pool: readonly WireCluster[],
  opts: {
    now: number;
    used: ReadonlySet<string>;
    score: (c: WireCluster) => number;
    pins?: readonly EditorsPin[];
    /**
     * Upgrade brief A3 (`frontPageGate`): automatic picks must also pass the
     * front-page gate. Editor pins are not filtered (an editor override).
     */
    gate?: (c: WireCluster) => boolean;
  },
): EditorsPick[] {
  const since = opts.now - PICKS_MAX_AGE_HOURS * 3_600_000;
  const eligible = pool.filter(
    (c) =>
      !opts.used.has(c.slug) &&
      Date.parse(c.eventTime) >= since &&
      !isRoutine(c) &&
      // The owner's Top stories rules (2026-12-17) apply here too: no
      // notice-only regulator items and no central-bank speeches.
      !keptOutOfTopStories(c) &&
      c.section !== "sports" &&
      c.section !== "eureka" &&
      (c.section === "technology" || hasSubstance(c)) &&
      (!opts.gate || opts.gate(c)),
  );
  const out: EditorsPick[] = [];
  const taken = new Set<string>();
  const add = (c: WireCluster, pinned: boolean) => {
    if (taken.has(c.slug) || out.length >= PICK_COUNT) return;
    taken.add(c.slug);
    out.push({ cluster: c, desk: pickDesk(c), pinned });
  };
  // Pins first (still current, still on the wire, not already on the page).
  const bySlug = new Map(pool.map((c) => [c.slug, c]));
  for (const p of opts.pins ?? []) {
    const c = bySlug.get(p.slug);
    if (c && Date.parse(p.until) > opts.now && !opts.used.has(c.slug)) add(c, true);
  }
  const ranked = [...eligible].sort((a, b) => opts.score(b) - opts.score(a));
  // One per desk, best first, then the next best of any desk.
  for (const desk of ["macro", "deals", "gulf", "tech"] as const) {
    if (out.some((p) => p.desk === desk)) continue;
    const c = ranked.find((x) => !taken.has(x.slug) && pickDesk(x) === desk);
    if (c) add(c, false);
  }
  for (const c of ranked) add(c, false);
  return out;
}

/* ------------------------------------------------------------------ */
/* 6.3 Tech & AI                                                       */
/* ------------------------------------------------------------------ */

export const TECH_COUNT = 5;
export const TECH_MAX_AGE_HOURS = 72;
/** Shares for "Chip and AI shares today" — already tracked, never added. */
export const CHIP_SHARES = ["NVDA", "AMD", "AVGO", "TSM", "ASML", "MU", "INTC", "QCOM"];

const TIERS: RegExp[] = [
  // 1. AI companies, models and funding
  /\b(openai|anthropic|xai|mistral|deepmind|gemini|chatgpt|claude|llama|copilot|ai (model|start-?up|company|lab)|language models?|llms?|genai|generative ai|ai funding)\b/i,
  // 2. Chips and chip supply
  /\b(nvidia|amd|broadcom|tsmc|asml|micron|intel|qualcomm|chips?|semiconductors?|gpus?|foundry|wafer|hbm)\b/i,
  // 3. Data centres and AI power demand
  /\b(data cent(er|re)s?|hyperscal\w+|cloud capex|power demand|compute capacity)\b/i,
  // 4. AI regulation and export controls
  /\b(ai act|ai (rules?|regulation|safety|policy)|export controls?|chip (curbs|ban|restrictions?))\b/i,
];
const ESSAY =
  /\b(church|faith|philosoph\w+|essay|opinion|ethic\w+|wording|what (is|are)|why we|how to)\b/i;

/** 1–4 by the brief's priority order; 5 for other technology. */
export function techTier(c: WireCluster): number {
  const head = c.sourceTitle ?? c.title;
  const i = TIERS.findIndex((re) => re.test(head));
  return i >= 0 ? i + 1 : 5;
}

/** A general-interest AI essay with no company, number or policy in it. */
export function isAiEssay(c: WireCluster): boolean {
  const head = c.sourceTitle ?? c.title;
  return (
    ESSAY.test(head) &&
    (c.tickers ?? []).length === 0 &&
    !FIGURE.test(text(c)) &&
    !POLICY.test(head)
  );
}

/**
 * Tech & AI: one lead and four more. AI and chips first by the brief's
 * priority order; at least three of five AI or chips when fresh stories
 * exist; general-interest essays sink below news. Stories already on the
 * page are skipped.
 */
export function techDesk(
  pool: readonly WireCluster[],
  opts: { now: number; used: ReadonlySet<string> },
): WireCluster[] {
  const since = opts.now - TECH_MAX_AGE_HOURS * 3_600_000;
  const fresh = pool.filter(
    (c) =>
      !opts.used.has(c.slug) &&
      Date.parse(c.eventTime) >= since &&
      !isRoutine(c) &&
      // AI, chips, data centres and AI policy from any section; other
      // technology only with a company, a figure or a policy in it.
      (techTier(c) <= 4 || (c.section === "technology" && hasSubstance(c))),
  );
  const key = (c: WireCluster) => [
    isAiEssay(c) ? 1 : 0,
    techTier(c),
    -c.importanceScore,
  ];
  const cmp = (a: WireCluster, b: WireCluster) => {
    const ka = key(a);
    const kb = key(b);
    for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i]! - kb[i]!;
    return 0;
  };
  const aiChips = fresh.filter((c) => techTier(c) <= 2 && !isAiEssay(c)).sort(cmp);
  const rest = fresh.filter((c) => !aiChips.includes(c)).sort(cmp);
  const minAi = Math.min(3, aiChips.length);
  const out = aiChips.slice(0, minAi);
  for (const c of [...aiChips.slice(minAi), ...rest].sort(cmp)) {
    if (out.length >= TECH_COUNT) break;
    out.push(c);
  }
  return out.sort(cmp);
}
