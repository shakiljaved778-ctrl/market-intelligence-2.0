/**
 * Front-page selection (owner's upgrade brief, 2 Jan 2027, A3–A5). PURE, rules
 * only, no model. The stored 0–100 importance score (lib/curation/rank.ts) is
 * NOT changed; this layer sits on top of it and decides which stories may
 * enter Top stories and Editor's Picks, and in what order. Switch:
 * `frontPageGate` (content/flags.ts). Settings: config/front-page.json.
 *
 *  1. Eligibility (A3): English, not a duplicate, title matches its reports,
 *     a market-moving event class, and either two independent sources or one
 *     primary source announcing a major event. Astronomy, sport, culture,
 *     routine notices, award notices, small press releases and shell filings
 *     never qualify (they keep their sections).
 *  2. frontPageScore 0–100 (A4): event class and reach 35, independent
 *     outlets 25, traction (coverage growth over 6/24/72 h) 20, size of the
 *     move in a linked instrument 20. Decay by class: macro and geopolitics
 *     halve in 48 h, corporate news in 24 h; measured from the LATEST report,
 *     so a new development refreshes a running story.
 *  3. Composition (A5): an international lead, at least one strong GCC story
 *     when one qualifies, at most two per class, one per event, and fewer
 *     stories rather than a lower bar.
 */
import raw from "@/config/front-page.json";
import { z } from "zod";
import { keptOutOfTopStories } from "@/content/top-stories";
import { isEnglish } from "@/lib/curation/language";
import { isFinancialSection } from "@/lib/curation/section";
import { isRoutine } from "@/lib/news/desks";
import type { WireCluster } from "@/lib/news/read";
import { RANKING_CONFIG, type RankingConfig } from "@/lib/ranking/config";
import {
  classifyEvent,
  DEAL,
  statedMovePct,
  statedUsdBn,
} from "@/lib/ranking/eventType";
import { indiaCentric } from "@/lib/ranking/financial-lead";
import { classifyRegion } from "@/lib/ranking/region";

const Schema = z.object({
  minIndependentSources: z.number().int().min(1),
  thresholds: z.object({
    dealUsdBn: z.number(),
    ipoUsdBn: z.number(),
    gccDealUsdBn: z.number(),
  }),
  weights: z.object({
    eventClass: z.number(),
    outlets: z.number(),
    traction: z.number(),
    move: z.number(),
  }),
  outletPoints: z.record(z.string(), z.number()),
  moveForFullPointsPct: z.number().positive(),
  halfLifeHours: z.object({
    macro: z.number(),
    corporate: z.number(),
    routine: z.number(),
  }),
  classWeights: z.record(z.string(), z.number()),
  regionalReach: z.number(),
  top: z.object({
    max: z.number().int(),
    maxPerClass: z.number().int(),
    minGcc: z.number().int(),
  }),
  hideScoreBelow: z.number(),
  fallbackLeadMaxAgeHours: z.number(),
  neverEligibleSources: z.array(z.string()),
});
export type FrontPageConfig = z.infer<typeof Schema>;
export const FRONT_PAGE_CONFIG: FrontPageConfig = Schema.parse(raw);

export type FrontPageClass =
  | "central_bank"
  | "macro"
  | "trade_geopolitics"
  | "bank_stress"
  | "markets"
  | "deal"
  | "ipo"
  | "gcc_policy"
  | "earnings"
  | "ai_chips"
  | "regulation";

const MACRO_CLASSES = new Set<FrontPageClass>([
  "central_bank",
  "macro",
  "trade_geopolitics",
  "bank_stress",
  "markets",
  "gcc_policy",
]);

const CB_DOC =
  /\b(Fed|Federal Reserve|FOMC|ECB|Bank of England|BoE|Bank of Japan|BoJ|PBoC|SAMA|CBUAE)\b.*\b(minutes|statement|decision|rate|rates)\b|\bminutes of the federal open market committee\b/i;
const TRADE =
  /\b(tariffs?|sanctions?|export (controls?|curbs?|limits?|ban)|(limits|curbs|restrictions) on .{0,40}(access|exports?|imports?|chips?|technology)|embargo|trade war|strikes? on|air ?strikes?|missile|war|Hormuz|blockade)\b/i;
// Minutes and policy statements of a rate-setting committee are major news,
// even though the routine-notice rule lists "minutes of" (it is there for
// the RBI's and others' administrative committees).
const MAJOR_CB_DOC =
  /\b(minutes of the federal open market committee|FOMC minutes|Fed minutes|(MPC|monetary policy committee) minutes|(monetary )?policy statement|rate decision)\b/i;
const BANK_STRESS =
  /\b(bank run|bail-?out|default(s|ed)?|bankrupt\w*|insolven\w*|collapse[sd]?|rescue (deal|package)|deposit flight)\b/i;
const MARKET_WORDS =
  /\b(stocks?|shares|equities|S&P|Nasdaq|Dow|FTSE|DAX|Nikkei|Hang Seng|Stoxx|Wall Street|oil|Brent|crude|WTI|gold|silver|copper|dollar|euro|yen|yuan|sterling|Treasury yields?|bond yields?|yields?|bitcoin)\b/i;
const MARKET_MOVE =
  /\b(rise[sd]?|rising|fall(s|en)?|fell|falling|gain(s|ed)?|los(e|es|t)|drop(s|ped)?|jump(s|ed)?|slip(s|ped)?|climb(s|ed)?|slide[sd]?|surge[sd]?|plunge[sd]?|tumble[sd]?|rall(y|ies|ied)|close[sd]?|ends?|ended|settle[sd]?|higher|lower|highs?|lows?|record)\b/i;
const SESSION_CLOSE =
  /\b(close[sd]?|ends?|ended|finish(es|ed)?|settle[sd]?|at settlement)\b/i;
const AI_CHIPS =
  /\b(AI|artificial intelligence|chips?|chipmakers?|semiconductors?|Nvidia|TSMC|ASML|AMD|Broadcom|Micron|OpenAI|Anthropic|data cent(er|re)s?)\b/;
const GCC_POLICY =
  /\b(QIA|Qatar Investment Authority|PIF|Public Investment Fund|ADIA|Mubadala|ADQ|Aramco|QatarEnergy|ADNOC|Tadawul|Qatar Stock Exchange|QSE|ADX|DFM|ministry of finance|sovereign (wealth )?fund|budget|OPEC\+?)\b/i;
const NEVER =
  /\b(award(s|ed)?|wins? .{0,30}award|recogni[sz]ed as|named (a|the) (best|top|leading)|ranked (among|as) (the )?(best|top)|certificat(e|ion) of excellence|anniversary|webinar|conference call (invitation|to discuss)|to (host|present at)|investor (day|conference)|class action|deadline alert|investors? who (lost|purchased))\b/i;
const PR_WIRE = /^prnewswire-/;
const SEC_FILING = /^sec-edgar-/;

const org = (sourceId: string): string => {
  const id = sourceId.replace(/^the-/, "");
  return id.startsWith("conversation") ? "conversation" : (id.split("-")[0] ?? id);
};

/** Independent organisations behind a story (QNA's two desks count once). */
export function independentSources(c: Pick<WireCluster, "sourceIds">): number {
  return new Set((c.sourceIds ?? []).map(org)).size;
}

const matchesSource = (id: string, patterns: readonly string[]) =>
  patterns.some((p) => (p.endsWith("*") ? id.startsWith(p.slice(0, -1)) : id === p));

const text = (c: WireCluster) => ({
  head: c.sourceTitle ?? c.title,
  all: `${c.sourceTitle ?? c.title}\n${c.dek ?? ""}`,
});

export interface FrontPageVerdict {
  eligible: boolean;
  cls: FrontPageClass | null;
  /** Why a story is not eligible (for the replay and the admin page). */
  reason: string | null;
  pool: "intl" | "me";
}

/**
 * PURE: the market-moving class of a story, or null. The December ranking
 * engine's event type first (central banks, OPEC, budgets, macro prints,
 * IPOs, shocks, deals, earnings, regulation), then the classes it lacks.
 */
export function frontPageClass(
  c: WireCluster,
  cfg: FrontPageConfig = FRONT_PAGE_CONFIG,
  ranking: RankingConfig = RANKING_CONFIG,
): FrontPageClass | null {
  const { head, all } = text(c);
  const pool = classifyRegion(head, c.dek, c.region);
  const ev = classifyEvent(head, c.dek, pool === "me", ranking);
  const usd = statedUsdBn(all) ?? 0;
  switch (ev.type) {
    case "opinion":
    case "ceremonial":
      return null;
    case "central_bank":
      return "central_bank";
    case "opec":
    case "fiscal":
    case "macro_print":
      return "macro";
    case "major_ipo":
      return pool === "me" || usd >= cfg.thresholds.ipoUsdBn ? "ipo" : null;
    case "deal":
      return usd >=
        (pool === "me" ? cfg.thresholds.gccDealUsdBn : cfg.thresholds.dealUsdBn)
        ? "deal"
        : null;
    case "market_shock":
      return "markets";
    case "earnings_top":
      return "earnings";
    case "regulatory":
      return "regulation";
    default:
      break;
  }
  if (CB_DOC.test(head)) return "central_bank";
  // A deal the December engine left as general news (its Middle East rule
  // needs a listed acquirer): the brief's size thresholds decide.
  if (
    DEAL.test(head) &&
    usd >= (pool === "me" ? cfg.thresholds.gccDealUsdBn : cfg.thresholds.dealUsdBn)
  )
    return "deal";
  if (
    BANK_STRESS.test(head) &&
    /\b(bank|lender|fund|insurer|developer|sovereign)\b/i.test(all)
  )
    return "bank_stress";
  if (TRADE.test(head)) return "trade_geopolitics";
  if (MARKET_WORDS.test(head) && MARKET_MOVE.test(head)) return "markets";
  if (pool === "me" && GCC_POLICY.test(head)) return "gcc_policy";
  if (
    AI_CHIPS.test(head) &&
    (statedUsdBn(all) !== null || (c.tickers ?? []).length > 0)
  )
    return "ai_chips";
  return null;
}

/** A primary source announcing a genuinely major event (A3, second route). */
const MAJOR_FOR_ONE_PRIMARY = new Set<FrontPageClass>([
  "central_bank",
  "macro",
  "trade_geopolitics",
]);

/** PURE: may this story enter Top stories or Editor's Picks (A3)? */
export function frontPageVerdict(
  c: WireCluster,
  sourceKinds: Readonly<Record<string, string>>,
  cfg: FrontPageConfig = FRONT_PAGE_CONFIG,
): FrontPageVerdict {
  const { head, all } = text(c);
  const pool = classifyRegion(head, c.dek, c.region);
  const no = (reason: string): FrontPageVerdict => ({
    eligible: false,
    cls: null,
    reason,
    pool,
  });
  if (!isEnglish(head, c.dek)) return no("not English");
  if (c.titleHeld) return no("title does not match its reports");
  if (!isFinancialSection(c.section)) return no(`section ${c.section}`);
  const ids = c.sourceIds ?? [];
  if (ids.length > 0 && ids.every((id) => matchesSource(id, cfg.neverEligibleSources)))
    return no("source never front page");
  if (keptOutOfTopStories(c) || (isRoutine(c) && !MAJOR_CB_DOC.test(head)))
    return no("routine notice");
  if (NEVER.test(head)) return no("award, event or notice");
  const cls = frontPageClass(c, cfg);
  if (!cls) return no("not a market-moving class");
  const usd = statedUsdBn(all) ?? 0;
  // Small press releases and shell or micro-cap filings: wire-only or
  // filing-only stories need a size at the deal/IPO threshold.
  if (ids.length > 0 && ids.every((id) => PR_WIRE.test(id) || SEC_FILING.test(id))) {
    const bar =
      cls === "ipo"
        ? cfg.thresholds.ipoUsdBn
        : pool === "me"
          ? cfg.thresholds.gccDealUsdBn
          : cfg.thresholds.dealUsdBn;
    if (usd < bar)
      return {
        eligible: false,
        cls,
        reason: "press release or filing below size threshold",
        pool,
      };
  }
  const independent = independentSources(c);
  const primary = ids.some(
    (id) => sourceKinds[id] === "primary" || sourceKinds[id] === "regulator",
  );
  const bigDeal =
    (cls === "deal" || cls === "ipo") && usd >= cfg.thresholds.dealUsdBn * 10;
  if (
    independent < cfg.minIndependentSources &&
    !(primary && (MAJOR_FOR_ONE_PRIMARY.has(cls) || bigDeal))
  )
    return { eligible: false, cls, reason: "one source", pool };
  return { eligible: true, cls, reason: null, pool };
}

/** Distinct source organisations first seen in the last `hours`. */
function orgsWithin(c: WireCluster, hours: number, now: number): number {
  const reports = c.reports ?? [];
  if (reports.length === 0) return 0;
  const seen = new Set<string>();
  for (const r of reports) {
    const t = Date.parse(r.at);
    if (Number.isFinite(t) && now - t <= hours * 3_600_000 && now - t >= -3_600_000)
      seen.add(r.source.split(/[\s—–-]/)[0]!.toLowerCase());
  }
  return seen.size;
}

export interface FrontPageScore {
  total: number;
  parts: { eventClass: number; outlets: number; traction: number; move: number };
  decay: number;
  cls: FrontPageClass;
}

/** PURE: frontPageScore 0–100 for an ELIGIBLE story (A4). */
export function frontPageScore(
  c: WireCluster,
  cls: FrontPageClass,
  pool: "intl" | "me",
  now: number,
  cfg: FrontPageConfig = FRONT_PAGE_CONFIG,
): FrontPageScore {
  const w = cfg.weights;
  const reach = pool === "intl" && !indiaCentric(c) ? 1 : cfg.regionalReach;
  const eventClass = w.eventClass * (cfg.classWeights[cls] ?? 0.5) * reach;
  const n = independentSources(c);
  const outlets = cfg.outletPoints[String(Math.min(4, Math.max(1, n)))] ?? 0;
  // Traction: how many outlets joined in the last 6, 24 and 72 hours.
  const t6 = orgsWithin(c, 6, now);
  const t24 = orgsWithin(c, 24, now);
  const t72 = orgsWithin(c, 72, now);
  const traction =
    w.traction *
    Math.min(
      1,
      (t6 * 1 + Math.max(0, t24 - t6) * 0.5 + Math.max(0, t72 - t24) * 0.25) / 3,
    );
  const movePct = Math.max(
    c.importance?.maxMovePct ?? 0,
    statedMovePct(text(c).head) ?? 0,
  );
  const move = w.move * Math.min(1, movePct / cfg.moveForFullPointsPct);
  const half = MACRO_CLASSES.has(cls)
    ? cfg.halfLifeHours.macro
    : cfg.halfLifeHours.corporate;
  const latest = Math.max(
    Date.parse(c.eventTime) || 0,
    ...(c.reports ?? []).map((r) => Date.parse(r.at) || 0),
  );
  const ageH = Math.max(0, (now - latest) / 3_600_000);
  const decay = Math.pow(0.5, ageH / half);
  const raw = eventClass + outlets + traction + move;
  return {
    total: Math.round(Math.min(100, raw * decay)),
    parts: {
      eventClass: Math.round(eventClass),
      outlets,
      traction: Math.round(traction),
      move: Math.round(move),
    },
    decay: Math.round(decay * 1000) / 1000,
    cls,
  };
}

export interface FrontPageSelection {
  lead: WireCluster | null;
  /** "Last session" when the lead is the fallback session wrap (A5). */
  leadLabel: string | null;
  top: WireCluster[];
  scores: Map<string, FrontPageScore>;
  /** Every considered story's verdict, for the replay and admin page. */
  verdicts: Map<string, FrontPageVerdict>;
}

/** Same event: a shared ticker or non-country entity and the same class. */
function sameEvent(
  a: WireCluster,
  b: WireCluster,
  ca: FrontPageClass,
  cb: FrontPageClass,
): boolean {
  if (ca !== cb) return false;
  const ta = new Set(a.tickers ?? []);
  return (b.tickers ?? []).some((t) => ta.has(t));
}

/**
 * PURE (A5): the front page. `pool` is every fresh story (the caller removes
 * editor's picks already placed). Lead: the highest-scoring INTERNATIONAL
 * eligible story; if none, the latest international session wrap within
 * fallbackLeadMaxAgeHours, labelled "Last session"; else no lead. Then the
 * rest by score, at most maxPerClass per class, one per event, at least
 * minGcc Gulf stories when any qualify, up to top.max in all.
 */
export function selectFrontPage(
  pool: readonly WireCluster[],
  opts: {
    now: number;
    sourceKinds: Readonly<Record<string, string>>;
    config?: FrontPageConfig;
  },
): FrontPageSelection {
  const cfg = opts.config ?? FRONT_PAGE_CONFIG;
  const verdicts = new Map<string, FrontPageVerdict>();
  const scores = new Map<string, FrontPageScore>();
  const eligible: { c: WireCluster; v: FrontPageVerdict; s: FrontPageScore }[] = [];
  for (const c of pool) {
    const v = frontPageVerdict(c, opts.sourceKinds, cfg);
    verdicts.set(c.slug, v);
    if (!v.eligible || !v.cls) continue;
    const s = frontPageScore(c, v.cls, v.pool, opts.now, cfg);
    scores.set(c.slug, s);
    eligible.push({ c, v, s });
  }
  eligible.sort((a, b) => b.s.total - a.s.total);

  const chosen: typeof eligible = [];
  const perClass = new Map<FrontPageClass, number>();
  const fits = (e: (typeof eligible)[number]) =>
    (perClass.get(e.s.cls) ?? 0) < cfg.top.maxPerClass &&
    !chosen.some((x) => x.c.slug === e.c.slug || sameEvent(x.c, e.c, x.s.cls, e.s.cls));
  const add = (e: (typeof eligible)[number]) => {
    chosen.push(e);
    perClass.set(e.s.cls, (perClass.get(e.s.cls) ?? 0) + 1);
  };

  let lead: WireCluster | null = null;
  let leadLabel: string | null = null;
  const intlLead = eligible.find((e) => e.v.pool === "intl" && !indiaCentric(e.c));
  if (intlLead) {
    add(intlLead);
    lead = intlLead.c;
  } else {
    // Weekend or holiday: the last session's wrap, never filler (A5).
    const wrap = [...pool]
      .filter((c) => {
        const v = verdicts.get(c.slug);
        const head = c.sourceTitle ?? c.title;
        return (
          v?.pool === "intl" &&
          isFinancialSection(c.section) &&
          isEnglish(head, c.dek) &&
          !c.titleHeld &&
          MARKET_WORDS.test(head) &&
          SESSION_CLOSE.test(head) &&
          opts.now - Date.parse(c.eventTime) <= cfg.fallbackLeadMaxAgeHours * 3_600_000
        );
      })
      .sort((a, b) => Date.parse(b.eventTime) - Date.parse(a.eventTime))[0];
    if (wrap) {
      lead = wrap;
      leadLabel = "Last session";
    }
  }
  // At least minGcc strong Gulf stories, then the rest by score.
  for (const e of eligible.filter((x) => x.v.pool === "me")) {
    if (chosen.filter((x) => x.v.pool === "me").length >= cfg.top.minGcc) break;
    if (chosen.length < cfg.top.max && fits(e)) add(e);
  }
  for (const e of eligible) {
    if (chosen.length >= cfg.top.max) break;
    if (fits(e)) add(e);
  }
  const top = chosen
    .filter((e) => e.c.slug !== lead?.slug)
    .sort((a, b) => b.s.total - a.s.total)
    .map((e) => e.c)
    .slice(0, cfg.top.max - (lead ? 1 : 0));
  return { lead, leadLabel, top, scores, verdicts };
}

/** PURE (A5): cards do not show an importance score below this. */
export function showImportance(
  score: number,
  cfg: FrontPageConfig = FRONT_PAGE_CONFIG,
): boolean {
  return score >= cfg.hideScoreBelow;
}
