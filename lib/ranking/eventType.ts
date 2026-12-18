import type { EventType, RankingConfig } from "./config";

/**
 * Front page v2: what kind of event a story reports, and how big it is.
 * PURE, rules only (no model). The first matching rule wins, in the order of
 * the weight table (most important first).
 */

export interface EventClass {
  type: EventType;
  /** 0.8–1.5: surprise, deal size against its threshold, or the % move. */
  magnitude: number;
  /** USD billions stated in the story, when one is. */
  usdBn: number | null;
  /** Largest % move stated in the headline, when one is. */
  movePct: number | null;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Whole-word matchers. Short names with a capital ("Fed", "BoE", "SEC") are
 * case-sensitive so "fed up" or "sec" never match; longer names are not.
 */
export function anyOf(names: readonly string[]): RegExp[] {
  return names.map((n) =>
    n.length <= 6 && /[A-Z]/.test(n)
      ? new RegExp(`(?<![A-Za-z])${esc(n)}(?![A-Za-z])`)
      : new RegExp(`(?<![A-Za-z])${esc(n)}(?![A-Za-z])`, "i"),
  );
}

const has = (text: string, res: RegExp[]) => res.some((r) => r.test(text));

/** USD amounts: "$2.5 billion", "$450m", "US$1bn", "USD 300 million". */
export function statedUsdBn(text: string): number | null {
  const re = /(?:US\$|\$|USD\s?)\s?(\d+(?:[.,]\d+)?)\s?(billion|bn|b|million|mn|m)\b/gi;
  let best: number | null = null;
  for (const m of text.matchAll(re)) {
    const v = Number((m[1] ?? "").replace(",", "."));
    if (!Number.isFinite(v)) continue;
    const unit = (m[2] ?? "").toLowerCase();
    const bn = unit.startsWith("b") ? v : v / 1000;
    if (best === null || bn > best) best = bn;
  }
  return best;
}

/** The largest % figure in the text ("2.4%", "3 per cent"). */
export function statedMovePct(text: string): number | null {
  let best: number | null = null;
  for (const m of text.matchAll(
    /(nearly|almost|close to|just under|about|around)?\s*(\d+(?:\.\d+)?)\s?(?:%|per ?cent)/gi,
  )) {
    // "nearly 2%" is under 2%: it must not clear a 2% bar.
    const hedge = (m[1] ?? "").toLowerCase();
    const raw = Number(m[2]);
    const v = hedge && hedge !== "about" && hedge !== "around" ? raw - 0.1 : raw;
    if (Number.isFinite(v) && (best === null || v > best)) best = v;
  }
  return best;
}

function clampMagnitude(v: number, cfg: RankingConfig): number {
  return Math.min(cfg.magnitude.max, Math.max(cfg.magnitude.min, v));
}

/** 1 at the threshold, +0.25 per doubling above it. */
function sizeMagnitude(value: number, threshold: number, cfg: RankingConfig): number {
  if (!(value > 0) || !(threshold > 0)) return cfg.magnitude.default;
  return clampMagnitude(1 + 0.25 * Math.log2(value / threshold), cfg);
}

const OPINION =
  /\b(opinion|commentary|op-ed|column|letter to the editor|explainer|podcast|quiz)\b|^(analysis|comment|view|viewpoint)\s*[:|–-]|\b\d+\s+(things|ways|stocks|reasons|charts)\b/i;
// Ceremonial items (greetings, national-day messages, condolences) are not
// news events and never enter the stack.
const CEREMONIAL =
  /\b(national day|congratulat\w*|greetings?|condolences?|felicitat\w*|cherished occasion|commemorat\w*|pays tribute|eid (greetings|mubarak))\b/i;
// A forecast or a bet about a decision is not the decision.
const FORECAST =
  /\b(expects?|expected to|forecasts?|sees|predicts?|bets?|odds|likely|could|may|might|economists?|analysts?|survey|poll|ahead of|preview|minutes)\b/i;
const RATE_WORDS =
  /\b(rates?|interest|hikes?|hiked|cuts?|cutting|holds?|held|unchanged|policy|decision|basis points?|bps?|tighten\w*|eas(e|es|ing))\b/i;
const OPEC = /\bOPEC\+?/;
const OPEC_WORDS =
  /\b(output|production|cuts?|quotas?|supply|decision|meeting|barrels)\b/i;
// A government's budget or tax policy, or a sovereign rating — not any body's
// "2027 budget" (a regulator's or a company's budget is not a fiscal event).
const FISCAL =
  /\b(national|federal|state|government|draft|general) budget\b|\bbudget (deficit|surplus)\b|\bstimulus (package|plan|measures)\b|\btax (cuts?|hikes?|reform|overhaul|increase)\b|\bsovereign (credit )?rating\b|\b(upgrades?|downgrades?|affirms?)\b.*\b(sovereign|country|kingdom|state)\b.*\b(rating|outlook)\b/i;
const FISCAL_GOV =
  /\b(government|national|federal|parliament|congress|cabinet|finance minist\w*|ministry of finance|treasury|chancellor|kingdom|state)\b|\b(U\.?S\.?|UK|Japan|China|India|Germany|France|Qatar|Saudi|UAE|Kuwait|Oman|Bahrain|Egypt)\b/i;
const MACRO =
  /\b(CPI|consumer prices?|inflation|payrolls|nonfarm|non-farm|jobs report|unemployment rate|GDP|gross domestic product|economy (grew|shrank|contracted|expanded))\b/i;
const MACRO_PLACES =
  /\b(U\.?S\.?|United States|American|China|Chinese|Qatar|Saudi|UAE|Emirat\w+|Kuwait|Oman|Bahrain|GCC|Gulf|euro ?zone|Britain|UK|Japan|India|Germany)\b/;
export const IPO =
  /\b(IPO|initial public offering|listing|lists on|debut|float(s|ation)?|goes public)\b/i;
const INDEX =
  /\b(S&P 500|S&P|Nasdaq|Dow|FTSE|DAX|CAC|Nikkei|Hang Seng|Sensex|Nifty|Stoxx|TASI|stocks|shares|equities|markets?|index)\b/i;
const COMMODITY = /\b(Brent|oil|crude|WTI|gold|silver|copper)\b/i;
const FX = /\b(dollar|euro|yen|yuan|sterling|pound|rupee|currency|FX)\b/i;
const SHOCK_WORDS =
  /\b(plunge[sd]?|plummet\w*|surge[sd]?|soar\w*|tumble[sd]?|crash\w*|rout|sell-?off|slump\w*|jump\w*|rall(y|ies|ied)|sink\w*|sank)\b/i;
export const DEAL =
  /\b(acquir\w+|acquisition|merger|merge|takeover|buyout|to buy|buys|bid for|stake|funding round|raises|raised|series [A-F]\b|investment round)\b/i;
const PE = /\b(private equity|buyout|PE firm)\b/i;
const VC = /\b(funding round|series [A-F]|seed round|venture|raises|raised)\b/i;
export const EARNINGS =
  /\b(earnings|profit|net income|revenue|quarterly results|results|Q[1-4]|first[- ]quarter|second[- ]quarter|third[- ]quarter|fourth[- ]quarter|full[- ]year)\b/i;
const ENFORCEMENT =
  /\b(charges?|charged|fine[sd]?|penalt(y|ies)|enforcement|settle[sd]?|settlement|sues|sued|lawsuit|bans?|banned|probe|investigat\w+|sanction\w*|suspend\w*|revok\w+)\b/i;
const SURPRISE = /\b(surprise|unexpected\w*|emergency|shock)\b/i;
const MOVE_ACTION = /\b(hikes?|hiked|raises?|raised|cuts?|cut|lowers?|lowered)\b/i;

/**
 * Classify a story. `middleEast` lowers the VC threshold (owner table:
 * Middle East rounds count from $25M).
 */
export function classifyEvent(
  title: string,
  dek: string | null,
  middleEast: boolean,
  cfg: RankingConfig,
): EventClass {
  const head = title;
  const text = `${title}\n${dek ?? ""}`;
  const usdBn = statedUsdBn(text);
  const movePct = statedMovePct(head);
  const out = (type: EventType, magnitude = cfg.magnitude.default): EventClass => ({
    type,
    magnitude: clampMagnitude(magnitude, cfg),
    usdBn,
    movePct,
  });

  if (OPINION.test(head)) return out("opinion");
  if (CEREMONIAL.test(head)) return out("ceremonial");

  if (
    has(head, anyOf(cfg.centralBanks)) &&
    RATE_WORDS.test(head) &&
    !FORECAST.test(head)
  )
    return out(
      "central_bank",
      SURPRISE.test(text) ? 1.4 : MOVE_ACTION.test(head) ? 1.2 : 1,
    );

  if (OPEC.test(head) && OPEC_WORDS.test(text)) return out("opec");

  if (FISCAL.test(head) && FISCAL_GOV.test(head)) return out("fiscal");

  if (MACRO.test(head) && MACRO_PLACES.test(text)) return out("macro_print");

  if (IPO.test(head)) {
    const gcc = has(text, anyOf(cfg.gccExchanges));
    if (gcc)
      return out(
        "major_ipo",
        usdBn ? sizeMagnitude(usdBn, cfg.deals.ipoMajorMinUsdBn, cfg) : 1,
      );
    if (usdBn !== null && usdBn >= cfg.deals.ipoMajorMinUsdBn)
      return out("major_ipo", sizeMagnitude(usdBn, cfg.deals.ipoMajorMinUsdBn, cfg));
  }

  if (movePct !== null && SHOCK_WORDS.test(head)) {
    const isCommodity = COMMODITY.test(head);
    const threshold = isCommodity
      ? cfg.marketShock.commodityMovePct
      : cfg.marketShock.indexMovePct;
    if ((INDEX.test(head) || isCommodity || FX.test(head)) && movePct >= threshold)
      return out("market_shock", sizeMagnitude(movePct, threshold, cfg));
  }

  if (DEAL.test(head) && usdBn !== null) {
    const vcMin = middleEast
      ? cfg.deals.vcRoundMinUsdBnMiddleEast
      : cfg.deals.vcRoundMinUsdBn;
    const threshold = PE.test(text)
      ? cfg.deals.peBuyoutMinUsdBn
      : VC.test(head) && !/\b(acquir|merger|takeover|buyout)/i.test(head)
        ? vcMin
        : cfg.deals.mnaMinUsdBn;
    if (usdBn >= threshold) return out("deal", sizeMagnitude(usdBn, threshold, cfg));
  }

  if (
    EARNINGS.test(head) &&
    has(head, anyOf([...cfg.topCompanies.global, ...cfg.topCompanies.gcc]))
  )
    return out("earnings_top");

  if (has(head, anyOf(cfg.regulators)) && ENFORCEMENT.test(head))
    return out("regulatory");

  return out("general");
}
