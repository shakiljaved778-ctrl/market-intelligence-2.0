import { z } from "zod";
import raw from "@/config/content-mix.json";
import { COUNTRY_TERMS } from "@/lib/curation/region";
import type { WireCluster } from "@/lib/news/read";

/**
 * Content mix engine (global repositioning, Phase 3; owner brief §5). An
 * ADDITIVE selection layer over the ranked wire: it never changes a story, its
 * rank or its stored region — it decides which stories fill a set of slots so
 * the slots follow the target mix in `config/content-mix.json`
 * (Global 50 · Qatar 20 · UAE 10 · Saudi 10 · rest of the Middle East 10).
 *
 * Geo-tagging is deterministic (decided at the Phase 0 gate): a story's
 * primary bucket comes from its stored region (lib/curation/region.ts) plus
 * the wider-MENA country names below; secondary buckets are the other regions
 * its headline and summary name. Computed on read, so every existing story is
 * tagged without touching it.
 *
 * Shortfall rule: a bucket without enough eligible stories passes its slots
 * down its backfill chain; slots nobody can fill stay empty. The caller passes
 * only fresh, substantive stories, so nothing stale or thin pads a slot. Each
 * shortfall is returned as a deviation and logged.
 */
export const BUCKETS = ["global", "qatar", "uae", "saudi", "mena"] as const;
export type Bucket = (typeof BUCKETS)[number];

export const BUCKET_LABELS: Record<Bucket, string> = {
  global: "Global",
  qatar: "Qatar",
  uae: "UAE",
  saudi: "Saudi Arabia",
  mena: "Middle East",
};

const BucketSchema = z.enum(BUCKETS);
const ConfigSchema = z
  .object({
    shares: z.record(BucketSchema, z.number().min(0).max(100)),
    backfill: z.record(BucketSchema, z.array(BucketSchema)),
    freshness: z.object({
      topStoriesMaxAgeHours: z.number().positive(),
      homepageMaxAgeHours: z.number().positive(),
    }),
    breaking: z.object({
      indexMovePct: z.number().positive(),
      oilMovePct: z.number().positive(),
      gccDealMinUsdBn: z.number().positive(),
      maxAgeHours: z.number().positive(),
    }),
  })
  .refine(
    (c) => Math.abs(BUCKETS.reduce((s, b) => s + (c.shares[b] ?? 0), 0) - 100) < 1e-9,
    { message: "content-mix shares must sum to 100" },
  );

export type MixConfig = z.infer<typeof ConfigSchema>;

/** The validated config. A malformed file fails the build/tests, never a page. */
export const MIX_CONFIG: MixConfig = ConfigSchema.parse(raw);

/** Middle East and North Africa outside the GCC (the GCC has its own terms). */
export const MENA_TERMS: readonly string[] = [
  "Egypt",
  "Egyptian",
  "Cairo",
  "Jordan",
  "Jordanian",
  "Amman",
  "Iraq",
  "Iraqi",
  "Baghdad",
  "Lebanon",
  "Lebanese",
  "Beirut",
  "Syria",
  "Syrian",
  "Yemen",
  "Iran",
  "Iranian",
  "Tehran",
  "Morocco",
  "Moroccan",
  "Tunisia",
  "Algeria",
  "Libya",
  "MENA",
  "Middle East",
];

/** Names that make a Gulf story also a global one (secondary tag only). */
const GLOBAL_TERMS: readonly string[] = [
  "U.S.",
  "United States",
  "Wall Street",
  "Federal Reserve",
  "Fed",
  "China",
  "Chinese",
  "Europe",
  "European",
  "ECB",
  "Japan",
  "India",
  "Britain",
  "UK",
  "IMF",
  "World Bank",
  "OPEC",
];

const termCache = new Map<string, RegExp>();
function find(text: string, term: string): number {
  let re = termCache.get(term);
  if (!re) {
    const esc = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    re = new RegExp(`(^|[^A-Za-z0-9])${esc}([^A-Za-z0-9]|$)`);
    termCache.set(term, re);
  }
  const m = re.exec(text);
  return m ? m.index : -1;
}

function firstMention(text: string, terms: readonly string[]): number {
  let best = -1;
  for (const t of terms) {
    const i = find(text, t);
    if (i >= 0 && (best < 0 || i < best)) best = i;
  }
  return best;
}

const ME_TERMS: Record<Exclude<Bucket, "global">, readonly string[]> = {
  qatar: COUNTRY_TERMS.QA,
  uae: COUNTRY_TERMS.AE,
  saudi: COUNTRY_TERMS.SA,
  mena: [...COUNTRY_TERMS.KW, ...COUNTRY_TERMS.BH, ...COUNTRY_TERMS.OM, ...MENA_TERMS],
};

export interface GeoTags {
  primary: Bucket;
  secondary: Bucket[];
}

type Geo = Pick<WireCluster, "region" | "title" | "dek" | "sourceTitle">;

/** PURE: primary and secondary mix buckets for a story. */
export function geoTags(c: Geo): GeoTags {
  const text = `${c.sourceTitle ?? c.title}\n${c.dek ?? ""}`;
  const mentions = (Object.keys(ME_TERMS) as Exclude<Bucket, "global">[])
    .map((b) => ({ b, at: firstMention(text, ME_TERMS[b]) }))
    .filter((m) => m.at >= 0)
    .sort((x, y) => x.at - y.at)
    .map((m) => m.b);

  let primary: Bucket;
  switch (c.region) {
    case "QA":
      primary = "qatar";
      break;
    case "AE":
      primary = "uae";
      break;
    case "SA":
      primary = "saudi";
      break;
    case "KW":
    case "BH":
    case "OM":
      primary = "mena";
      break;
    case "GCC":
      // A Gulf-wide story: the first Gulf country it names, else the region.
      primary = mentions[0] ?? "mena";
      break;
    default:
      // Stored as global: a wider-MENA story (Egypt, Jordan …) is regional.
      primary = firstMention(text, MENA_TERMS) >= 0 ? "mena" : "global";
  }
  const secondary = new Set<Bucket>(mentions.filter((b) => b !== primary));
  if (primary !== "global" && firstMention(text, GLOBAL_TERMS) >= 0)
    secondary.add("global");
  return { primary, secondary: [...secondary] };
}

/** PURE: slots per bucket for `n` slots (largest remainder; ties in BUCKETS order). */
export function allocate(
  n: number,
  shares: MixConfig["shares"],
): Record<Bucket, number> {
  const exact = BUCKETS.map((b) => ({ b, v: ((shares[b] ?? 0) * n) / 100 }));
  const out = Object.fromEntries(exact.map((e) => [e.b, Math.floor(e.v)])) as Record<
    Bucket,
    number
  >;
  let left = n - exact.reduce((s, e) => s + Math.floor(e.v), 0);
  const order = [...exact].sort(
    (x, y) => y.v - Math.floor(y.v) - (x.v - Math.floor(x.v)),
  );
  for (const e of order) {
    if (left <= 0) break;
    out[e.b] += 1;
    left -= 1;
  }
  return out;
}

export interface Deviation {
  bucket: Bucket;
  wanted: number;
  filled: number;
  /** Where the shortfall went: bucket → slots it took over. */
  backfilledBy: Partial<Record<Bucket, number>>;
  /** Slots nobody could fill (left empty, never padded). */
  unfilled: number;
}

export interface MixResult<T> {
  picks: T[];
  bucketOf: Map<T, Bucket>;
  target: Record<Bucket, number>;
  actual: Record<Bucket, number>;
  deviations: Deviation[];
}

const zero = (): Record<Bucket, number> =>
  Object.fromEntries(BUCKETS.map((b) => [b, 0])) as Record<Bucket, number>;

/**
 * PURE: choose `slots` stories from `pool` (already ranked, fresh and
 * substantive) to follow the mix. `preplaced` buckets (e.g. the Mizaan
 * Original in a global slot) count towards their quota.
 *
 * Output order alternates Global and Middle East by rank (each side in its own
 * rank order), so any prefix of the list — the first three cards, say — shows
 * both. `order: "newest"` returns the picks newest first instead.
 */
export function selectMix<T extends Geo & { slug: string; eventTime: string }>(
  pool: readonly T[],
  slots: number,
  opts: {
    config?: MixConfig;
    preplaced?: Bucket[];
    order?: "alternate" | "newest";
  } = {},
): MixResult<T> {
  const cfg = opts.config ?? MIX_CONFIG;
  const target = allocate(slots + (opts.preplaced?.length ?? 0), cfg.shares);
  for (const b of opts.preplaced ?? []) target[b] = Math.max(0, target[b] - 1);

  const byBucket = new Map<Bucket, T[]>(BUCKETS.map((b) => [b, []]));
  const bucketOf = new Map<T, Bucket>();
  const seen = new Set<string>();
  for (const c of pool) {
    if (seen.has(c.slug)) continue;
    seen.add(c.slug);
    const b = geoTags(c).primary;
    bucketOf.set(c, b);
    byBucket.get(b)!.push(c);
  }

  const chosen = new Map<Bucket, T[]>(BUCKETS.map((b) => [b, []]));
  const remaining = (b: Bucket) => byBucket.get(b)!.length - chosen.get(b)!.length;
  const takeFrom = (b: Bucket, k: number): number => {
    const got = byBucket
      .get(b)!
      .slice(chosen.get(b)!.length, chosen.get(b)!.length + k);
    chosen.get(b)!.push(...got);
    return got.length;
  };

  // First pass: each bucket takes up to its own quota.
  const short: { bucket: Bucket; missing: number }[] = [];
  for (const b of BUCKETS) {
    const got = takeFrom(b, target[b]);
    if (got < target[b]) short.push({ bucket: b, missing: target[b] - got });
  }
  // Second pass: shortfalls walk their backfill chain.
  const deviations: Deviation[] = [];
  for (const s of short) {
    let missing = s.missing;
    const backfilledBy: Partial<Record<Bucket, number>> = {};
    for (const next of cfg.backfill[s.bucket] ?? []) {
      if (missing <= 0) break;
      const got = takeFrom(next, Math.min(missing, remaining(next)));
      if (got > 0) backfilledBy[next] = (backfilledBy[next] ?? 0) + got;
      missing -= got;
    }
    deviations.push({
      bucket: s.bucket,
      wanted: target[s.bucket],
      filled: target[s.bucket] - s.missing,
      backfilledBy,
      unfilled: missing,
    });
  }

  const actual = zero();
  for (const b of BUCKETS) actual[b] = chosen.get(b)!.length;

  let picks: T[];
  if (opts.order === "newest") {
    picks = BUCKETS.flatMap((b) => chosen.get(b)!).sort(
      (a, b) => Date.parse(b.eventTime) - Date.parse(a.eventTime),
    );
  } else {
    const rank = new Map(pool.map((c, i) => [c.slug, i]));
    const byRank = (a: T, b: T) => rank.get(a.slug)! - rank.get(b.slug)!;
    const global = [...chosen.get("global")!].sort(byRank);
    const region = BUCKETS.filter((b) => b !== "global")
      .flatMap((b) => chosen.get(b)!)
      .sort(byRank);
    picks = [];
    // Start with whichever side holds the stronger story.
    let g = 0;
    let r = 0;
    let turnGlobal =
      global[0] !== undefined &&
      (region[0] === undefined || byRank(global[0], region[0]) < 0);
    while (g < global.length || r < region.length) {
      if ((turnGlobal && g < global.length) || r >= region.length)
        picks.push(global[g++]!);
      else picks.push(region[r++]!);
      turnGlobal = !turnGlobal;
    }
  }
  return { picks, bucketOf, target, actual, deviations };
}

/** Log a selection's shortfalls once per render (structured, for the logs). */
export function logDeviations(slot: string, deviations: Deviation[]): void {
  for (const d of deviations) {
    console.info(
      `[mix] ${slot}: ${d.bucket} short ${d.wanted - d.filled}/${d.wanted}` +
        (Object.keys(d.backfilledBy).length
          ? ` → backfilled by ${Object.entries(d.backfilledBy)
              .map(([b, n]) => `${b}×${n}`)
              .join(", ")}`
          : "") +
        (d.unfilled > 0 ? `, ${d.unfilled} left empty` : ""),
    );
  }
}

const HOUR_MS = 3_600_000;

/** PURE: stories not older than `hours` (and not future-dated beyond an hour). */
export function withinHours<T extends { eventTime: string }>(
  list: readonly T[],
  hours: number,
  now: number,
): T[] {
  return list.filter((c) => {
    const t = Date.parse(c.eventTime);
    return Number.isFinite(t) && t <= now + HOUR_MS && now - t <= hours * HOUR_MS;
  });
}

export interface MixedTop<T> {
  /** Ranked picks for the homepage top slots, fresh ones first. */
  picks: T[];
  bucketOf: Map<T, Bucket>;
  deviations: Deviation[];
  /** Picks older than the top-story window (demoted below the fresh ones). */
  demoted: number;
}

/**
 * PURE: the homepage's top slots (Top Stories + lead + hero rail + three-up)
 * under the mix. Top stories come from the last `topStoriesMaxAgeHours`; when
 * those cannot fill the slots, stories up to `homepageMaxAgeHours` old fill
 * the rest AFTER every fresh one (demoted, and counted). Nothing older.
 */
export function mixedTop<T extends Geo & { slug: string; eventTime: string }>(
  pool: readonly T[],
  slots: number,
  opts: { now: number; preplaced?: Bucket[]; config?: MixConfig },
): MixedTop<T> {
  const cfg = opts.config ?? MIX_CONFIG;
  const pre = opts.preplaced ?? [];
  const fresh = withinHours(pool, cfg.freshness.topStoriesMaxAgeHours, opts.now);
  const first = selectMix(fresh, slots, { config: cfg, preplaced: pre });
  if (first.picks.length >= slots)
    return {
      picks: first.picks,
      bucketOf: first.bucketOf,
      deviations: first.deviations,
      demoted: 0,
    };
  const taken = new Set(first.picks.map((p) => p.slug));
  const day = withinHours(pool, cfg.freshness.homepageMaxAgeHours, opts.now).filter(
    (c) => !taken.has(c.slug),
  );
  const placed = [...pre, ...first.picks.map((p) => first.bucketOf.get(p)!)];
  const second = selectMix(day, slots - first.picks.length, {
    config: cfg,
    preplaced: placed,
  });
  const bucketOf = new Map([...first.bucketOf, ...second.bucketOf]);
  return {
    picks: [...first.picks, ...second.picks],
    bucketOf,
    deviations: second.deviations,
    demoted: second.picks.length,
  };
}
