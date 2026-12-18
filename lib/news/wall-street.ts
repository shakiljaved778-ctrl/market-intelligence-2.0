import raw from "@/config/wall-street.json";
import { isLargeCapTicker } from "@/content/us-large-caps";
import type { WireCluster } from "@/lib/news/read";
import { LABEL_RULES, labelHolds, type M2Label } from "@/lib/news/labels";

/**
 * The homepage's Wall Street block (owner request, 2026-12-01): the biggest US
 * market news — Federal Reserve and fiscal policy, earnings, IPOs, deals and
 * the shares that moved most — ordered by the existing importance score.
 *
 * PURE and deterministic, like topics and sections: a story's kind comes from
 * its sources, its topics, its instruments and committed terms
 * (config/wall-street.json), never from a model. The ranking engine is not
 * touched: this layer only picks from the ranked wire.
 */
export type WallStreetKind =
  | "fed"
  | "fiscal"
  | "economy"
  | "earnings"
  | "ipo"
  | "deal"
  | "mover"
  | "company"
  | "markets"
  | "regulation";

export const KIND_LABELS: Record<WallStreetKind, string> = {
  fed: "Federal Reserve",
  fiscal: "Fiscal policy",
  economy: "US economy",
  earnings: "Earnings",
  ipo: "IPO",
  deal: "Deal",
  mover: "Big mover",
  company: "Company news",
  markets: "Wall Street",
  regulation: "Regulation",
};

export interface WallStreetConfig {
  size: number;
  maxPerKind: number;
  windowHours: number;
  moverThresholdPct: number;
  moversCount: number;
  moverMaxAgeHours: number;
  sources: {
    fed: string[];
    fiscal: string[];
    economy: string[];
    ipo: string[];
    filings: string[];
  };
  fedPolicyTerms: string[];
  fedNamedTerms: string[];
  fiscalTerms: string[];
  /** A fiscal source's item counts only when it is about the budget (the CBO also publishes on defence programmes, staff and events). */
  fiscalSourceTerms: string[];
  economyTerms: string[];
  /**
   * Sections where a company-name match is trusted. The ticker dictionary also
   * matches ordinary words ("Amazon" the river, 2026-12-01), so outside these
   * sections a story counts as company news only through an SEC filing.
   */
  companySections: string[];
  /** US markers for economic data ("US" is safe in a headline next to a data term). */
  usEconomyTerms: string[];
  usTerms: string[];
  marketsTerms: string[];
  exchangeTag: string;
}

export const WALL_STREET_CONFIG: WallStreetConfig = raw as WallStreetConfig;

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** One case-insensitive regex for a term list, on word edges (plurals included). */
function termsRe(terms: readonly string[]): RegExp {
  return new RegExp(
    `(?<![a-z0-9])(?:${terms.map((t) => escape(t.toLowerCase())).join("|")})(?:s|es)?(?![a-z0-9])`,
    "i",
  );
}

/** "US" in capitals — lower-case "us" is the pronoun. */
const US_WORD = /(?<![A-Za-z])US(?![A-Za-z])/;

/** Headlines name the Federal Reserve as "Fed" — capitalised, so "fed up" is not it. */
const FED_WORD = /(?<![A-Za-z])Fed(?![a-z])/;

interface Compiled {
  cfg: WallStreetConfig;
  fedPolicy: RegExp;
  fedNamed: RegExp;
  fiscal: RegExp;
  fiscalSource: RegExp;
  economy: RegExp;
  usEconomy: RegExp;
  us: RegExp;
  markets: RegExp;
  exchange: RegExp;
}

const cache = new WeakMap<WallStreetConfig, Compiled>();
function compiled(cfg: WallStreetConfig): Compiled {
  let c = cache.get(cfg);
  if (!c) {
    c = {
      cfg,
      fedPolicy: termsRe(cfg.fedPolicyTerms),
      fedNamed: termsRe(cfg.fedNamedTerms),
      fiscal: termsRe(cfg.fiscalTerms),
      fiscalSource: termsRe(cfg.fiscalSourceTerms),
      economy: termsRe(cfg.economyTerms),
      usEconomy: termsRe(cfg.usEconomyTerms.filter((t) => t !== "us")),
      us: termsRe(cfg.usTerms),
      markets: termsRe(cfg.marketsTerms),
      exchange: new RegExp(cfg.exchangeTag, "i"),
    };
    cache.set(cfg, c);
  }
  return c;
}

const has = (list: readonly string[], ids: readonly string[]) =>
  ids.some((id) => list.includes(id));

/**
 * PURE: the Wall Street kind of a story, or null when it is not US-market
 * news. `movers` maps a ticker to its latest signed % move (stored quotes).
 * The first rule that matches wins, in this order: Fed, fiscal, US economy, earnings,
 * IPO, deal, big mover, large-company news, broad market news.
 */
export function wallStreetKind(
  c: WireCluster,
  movers: ReadonlyMap<string, number> = new Map(),
  cfg: WallStreetConfig = WALL_STREET_CONFIG,
): WallStreetKind | null {
  // Gulf stories have their own rails; Eureka and sport are not market news.
  if (c.region !== "GLOBAL" || c.section === "eureka" || c.section === "sports")
    return null;
  const k = compiled(cfg);
  const title = c.sourceTitle ?? c.title;
  const text = `${title} ${c.dek ?? ""}`;
  const src = c.sourceIds ?? [];
  const tickers = c.tickers ?? [];
  const topics = c.topics ?? [];
  const fromFilings = has(cfg.sources.filings, src);
  const business = fromFilings || cfg.companySections.includes(c.section);
  const largeCap = business && tickers.some((t) => isLargeCapTicker(t));
  const listed = largeCap || k.exchange.test(text);
  const usContext = listed || k.us.test(text);

  // Federal Reserve: its own feeds when the item is about policy (its press
  // feed also carries bank-application approvals and enforcement notices);
  // speeches always; other reports when they name the Fed AND a policy term.
  if (has(cfg.sources.fed, src)) {
    if (src.includes("fed-speeches") || k.fedPolicy.test(text)) return "fed";
  } else if ((k.fedNamed.test(text) || FED_WORD.test(text)) && k.fedPolicy.test(text))
    return "fed";

  if (has(cfg.sources.fiscal, src)) {
    if (k.fiscalSource.test(title)) return "fiscal";
  } else if (k.fiscal.test(text) && k.us.test(text)) return "fiscal";

  // US economic data: the BLS and Census feeds, or a US data release by name.
  if (has(cfg.sources.economy, src)) return "economy";
  if (k.economy.test(text) && (US_WORD.test(text) || k.usEconomy.test(text)))
    return "economy";

  if (topics.includes("earnings") && (fromFilings || listed)) return "earnings";

  if (has(cfg.sources.ipo, src)) return "ipo";
  if (topics.includes("ipo") && usContext) return "ipo";

  if (topics.includes("mergers") && (fromFilings || listed)) return "deal";

  const threshold = cfg.moverThresholdPct;
  if (business && tickers.some((t) => Math.abs(movers.get(t) ?? 0) >= threshold))
    return "mover";

  if (fromFilings || largeCap) return "company";
  if (k.markets.test(text)) return "markets";
  return null;
}

export interface WallStreetPick {
  cluster: WireCluster;
  kind: WallStreetKind;
}

/**
 * PURE: the block's stories — US-market stories from the last `windowHours`,
 * in importance order (the existing score), at most `maxPerKind` of each kind
 * so one busy kind (an earnings day, a run of Fed speeches) cannot fill it.
 * Slots a capped kind leaves empty go to the next stories in importance order.
 */
export function selectWallStreet(
  ranked: readonly WireCluster[],
  opts: {
    now: number;
    movers?: ReadonlyMap<string, number>;
    exclude?: ReadonlySet<string>;
    config?: WallStreetConfig;
    /** Mizaan 2.0 label rule table (5.3): keep a kind only when its rule holds. */
    checkLabels?: boolean;
  },
): WallStreetPick[] {
  const cfg = opts.config ?? WALL_STREET_CONFIG;
  const since = opts.now - cfg.windowHours * 3_600_000;
  const candidates: WallStreetPick[] = [];
  for (const c of ranked) {
    if (opts.exclude?.has(c.slug)) continue;
    const t = Date.parse(c.eventTime);
    if (!Number.isFinite(t) || t < since || t > opts.now + 3_600_000) continue;
    const raw = wallStreetKind(c, opts.movers, cfg);
    const kind = raw && opts.checkLabels ? checkedKind(c, raw) : raw;
    if (kind) candidates.push({ cluster: c, kind });
  }
  candidates.sort((a, b) => b.cluster.importanceScore - a.cluster.importanceScore);
  const perKind = new Map<WallStreetKind, number>();
  const out: WallStreetPick[] = [];
  for (const p of candidates) {
    if (out.length >= cfg.size) break;
    const n = perKind.get(p.kind) ?? 0;
    if (n >= cfg.maxPerKind) continue;
    perKind.set(p.kind, n + 1);
    out.push(p);
  }
  return out;
}

export interface MoverQuote {
  symbol: string;
  changePct: number;
  asOf: string;
}

/**
 * PURE: the S&P 500 shares that moved most, from stored quotes no older than
 * `moverMaxAgeHours` (an older quote's move is not today's). Sorted by the
 * size of the move, either way.
 */
export function wallStreetMovers<T extends MoverQuote>(
  quotes: readonly T[],
  now: number,
  cfg: WallStreetConfig = WALL_STREET_CONFIG,
): T[] {
  const since = now - cfg.moverMaxAgeHours * 3_600_000;
  return quotes
    .filter(
      (q) =>
        isLargeCapTicker(q.symbol) &&
        Number.isFinite(q.changePct) &&
        q.changePct !== 0 &&
        Date.parse(q.asOf) >= since,
    )
    .sort((a, b) => Math.abs(b.changePct) - Math.abs(a.changePct))
    .slice(0, cfg.moversCount);
}

/**
 * PURE: the newest story about each mover (from the ranked wire), so the
 * strip links a share's move to the news about it. Absent when there is none.
 */
export function storiesForMovers(
  symbols: readonly string[],
  ranked: readonly WireCluster[],
  now: number,
  cfg: WallStreetConfig = WALL_STREET_CONFIG,
): Map<string, WireCluster> {
  const since = now - cfg.windowHours * 3_600_000;
  const out = new Map<string, WireCluster>();
  for (const sym of symbols) {
    const hit = ranked
      .filter(
        (c) => (c.tickers ?? []).includes(sym) && Date.parse(c.eventTime) >= since,
      )
      .sort((a, b) => Date.parse(b.eventTime) - Date.parse(a.eventTime))[0];
    if (hit) out.set(sym, hit);
  }
  return out;
}

/**
 * PURE: the movers strip's rule in words (v3 L6, `trustV3`): the universe,
 * the ranking, the cut-off and how old a price can be. `tracked` is how many
 * S&P 500 members Mizaan prices (content/instruments.ts).
 */
export function moversRule(
  tracked: number,
  cfg: WallStreetConfig = WALL_STREET_CONFIG,
): string {
  return (
    `How this list is made: the ${tracked} S&P 500 companies Mizaan prices, ranked by ` +
    `the size of their latest daily move, up or down; the top ${cfg.moversCount} are shown. ` +
    "S&P 500 membership is the only size test. Prices are stored quotes re-priced in " +
    "turn, about every one to two hours in the US session, so a move can lag the market; " +
    `each row shows its source and time, and quotes older than ${cfg.moverMaxAgeHours} hours are left out. ` +
    "Not investment advice."
  );
}

/** The Mizaan 2.0 rule behind each Wall Street kind (null: no rule to check). */
const RULE_FOR: Partial<Record<WallStreetKind, M2Label>> = {
  earnings: "earnings",
  deal: "deal",
  mover: "mover",
  fiscal: "fiscal",
  fed: "monetary",
  ipo: "ipo",
};

const ENFORCEMENT_RE =
  /\b(charges?|charged|enforcement|fraud\w*|indict\w*|penalt\w*|insider trading|class action|lawsuit)\b/i;
const US_CONTEXT =
  /\b(SEC|CFTC|FINRA|DOJ|U\.S\.|US|Nasdaq|NYSE|Wall Street|Treasury)\b/;

/**
 * PURE (Mizaan 2.0, audit #5): the kind when its label rule holds; otherwise
 * Regulation for a US enforcement or regulatory story, else null — the story
 * leaves the block rather than carry a wrong label.
 */
export function checkedKind(
  c: WireCluster,
  kind: WallStreetKind,
): WallStreetKind | null {
  const text = `${c.sourceTitle ?? c.title} ${c.dek ?? ""}`;
  // A US enforcement action is Regulation whatever kind the topic rules gave
  // it (replay, 10 Dec: "SEC Charges 26 Individuals…" read as Company news).
  if (kind !== "fed" && ENFORCEMENT_RE.test(text) && US_CONTEXT.test(text))
    return "regulation";
  const rule = RULE_FOR[kind];
  if (!rule || labelHolds(rule, text)) return kind;
  // A real company story whose headline does not speak of the share price is
  // company news, not a Big mover; a regulator's notice is neither.
  if (kind === "mover" && !(LABEL_RULES.mover.forbids?.test(text) ?? false))
    return "company";
  if (labelHolds("regulation", text) && US_CONTEXT.test(text)) return "regulation";
  return null;
}
