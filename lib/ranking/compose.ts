import { RANKING_CONFIG, type RankingConfig } from "./config";
import type { Pool } from "./region";
import type { RankedStory } from "./rankStories";

/**
 * Front page v2, A3–A4: the Lead Stack — 1 hero + 5 — from ranked stories.
 * PURE. Slot order (config.stack.slots): International, International,
 * Middle East, Middle East, International, Middle East. The hero is always
 * International: with no International story of event weight ≥ 75 it is the
 * "Global Markets Wrap", never a Middle East story (only an editor pin with
 * `allowRegionalHero` can put one there).
 */

export type Badge =
  | "Breaking"
  | "Top GCC Story"
  | "Coming up"
  | "Analysis"
  | "Week Ahead"
  | "Pinned";

export interface StorySlot {
  kind: "story";
  slot: number;
  pool: Pool;
  story: RankedStory;
  badges: Badge[];
  /** Slot 3 (the GCC lead) is drawn larger. */
  emphasis: boolean;
}

export interface WrapSlot {
  kind: "wrap";
  slot: 1;
  pool: "intl";
  /** Why the wrap leads: no International story reached the hero bar. */
  reason: string;
}

export type StackSlot = StorySlot | WrapSlot;

export interface StackOverride {
  slug: string;
  action: "pin" | "boost" | "demote" | "kill";
  /** pin: the slot (1–6). */
  slot?: number;
  /** boost/demote: score multiplier (defaults 1.5 / 0.5). */
  factor?: number;
  /** pin to slot 1 of a Middle East story: needs this, set by an editor. */
  allowRegionalHero?: boolean;
  /** ISO; the override lapses after it. */
  expiresAt: string;
}

export interface LeadStack {
  breaking: RankedStory | null;
  slots: StackSlot[];
  /** Fewer than six stories cleared the bar; fill pieces were used. */
  slowNews: boolean;
}

export interface ComposeOptions {
  now: number;
  overrides?: readonly StackOverride[];
  /**
   * Slow-news fill: Mizaan Analysis / Week Ahead pieces, already ranked
   * (kind "analysis"), used only when the news pools run short.
   */
  fill?: readonly (RankedStory & { fillLabel: "Analysis" | "Week Ahead" })[];
  config?: RankingConfig;
}

function activeOverrides(
  list: readonly StackOverride[] | undefined,
  now: number,
): StackOverride[] {
  return (list ?? []).filter((o) => Date.parse(o.expiresAt) > now);
}

export function composeStack(
  ranked: readonly RankedStory[],
  opts: ComposeOptions,
): LeadStack {
  const cfg = opts.config ?? RANKING_CONFIG;
  const st = cfg.stack;
  const overrides = activeOverrides(opts.overrides, opts.now);
  const killed = new Set(
    overrides.filter((o) => o.action === "kill").map((o) => o.slug),
  );
  const factor = new Map<string, number>();
  for (const o of overrides) {
    if (o.action === "boost") factor.set(o.slug, o.factor ?? 1.5);
    if (o.action === "demote") factor.set(o.slug, o.factor ?? 0.5);
  }

  const excluded = new Set(cfg.excludedEventTypes);
  const pinnedSlugs = new Set(
    overrides.filter((o) => o.action === "pin").map((o) => o.slug),
  );
  const pool = ranked
    .filter((s) => !killed.has(s.cluster.slug) && !excluded.has(s.eventType))
    .map((s) => {
      const f = factor.get(s.cluster.slug);
      return f ? { ...s, score: Math.round(s.score * f * 100) / 100 } : s;
    })
    .filter((s) => s.score >= st.minScore || pinnedSlugs.has(s.cluster.slug))
    .sort((a, b) => b.score - a.score);

  const breaking =
    pool.find(
      (s) =>
        s.eventWeight >= st.breakingMinEventWeight &&
        s.ageMinutes <= st.breakingMaxAgeMinutes,
    ) ?? null;

  const slots: (StackSlot | null)[] = [null, null, null, null, null, null];
  const used = new Set<string>();
  const perType = new Map<string, number>();
  const perCompany = new Map<string, number>();

  const fits = (s: RankedStory) =>
    !used.has(s.cluster.slug) &&
    (st.capExemptEventTypes.includes(s.eventType) ||
      (perType.get(s.eventType) ?? 0) < st.maxPerEventType) &&
    (!s.companyKey || (perCompany.get(s.companyKey) ?? 0) < st.maxPerCompany);

  const place = (i: number, s: RankedStory, badges: Badge[]) => {
    used.add(s.cluster.slug);
    perType.set(s.eventType, (perType.get(s.eventType) ?? 0) + 1);
    if (s.companyKey)
      perCompany.set(s.companyKey, (perCompany.get(s.companyKey) ?? 0) + 1);
    slots[i] = {
      kind: "story",
      slot: i + 1,
      pool: s.pool,
      story: s,
      badges,
      emphasis: i === 2,
    };
  };

  // 1. Editor pins (a Middle East pin may lead only with allowRegionalHero).
  for (const o of overrides.filter((x) => x.action === "pin")) {
    const s = pool.find((p) => p.cluster.slug === o.slug);
    const i = (o.slot ?? 0) - 1;
    if (!s || i < 0 || i > 5 || slots[i] || used.has(s.cluster.slug)) continue;
    if (i === 0 && s.pool === "me" && !o.allowRegionalHero) continue;
    place(i, s, ["Pinned"]);
  }

  const intl = pool.filter((s) => s.pool === "intl");
  const me = pool.filter((s) => s.pool === "me");
  const next = (from: RankedStory[]) => from.find(fits) ?? null;

  // 2. Hero: an International breaking story, else the best International
  //    story at or above the hero bar, else the Global Markets Wrap.
  if (!slots[0]) {
    const hero =
      breaking && breaking.pool === "intl" && fits(breaking)
        ? breaking
        : (intl.find((s) => fits(s) && s.eventWeight >= st.heroMinEventWeight) ?? null);
    if (hero) place(0, hero, breaking === hero ? ["Breaking"] : []);
    else
      slots[0] = {
        kind: "wrap",
        slot: 1,
        pool: "intl",
        reason: "No international story reached the hero bar",
      };
  }

  // 3. A Middle East breaking story takes slot 3 (never the hero).
  if (!slots[2] && breaking && breaking.pool === "me" && fits(breaking))
    place(2, breaking, ["Breaking"]);

  // 4. Fill the rest in slot order; a short pool borrows from the other one,
  //    except that slot 1 is never filled from the Middle East pool.
  st.slots.forEach((want, i) => {
    if (slots[i]) return;
    const own = want === "intl" ? intl : me;
    const other = want === "intl" ? me : intl;
    const s = next(own) ?? (i === 0 ? null : next(other));
    if (s) place(i, s, []);
  });

  // 5. Slow news: Analysis / Week Ahead pieces, labelled; never filler news.
  let slowNews = false;
  for (let i = 1; i < 6; i++) {
    if (slots[i]) continue;
    const f = (opts.fill ?? []).find((x) => !used.has(x.cluster.slug));
    if (!f) continue;
    slowNews = true;
    used.add(f.cluster.slug);
    slots[i] = {
      kind: "story",
      slot: i + 1,
      pool: f.pool,
      story: f,
      badges: [f.fillLabel],
      emphasis: i === 2,
    };
  }

  // 6. "Top GCC Story": the GCC lead in slot 3 outscored every International
  //    story (it still does not lead; it is drawn larger, with this badge).
  const s3 = slots[2];
  if (s3?.kind === "story" && s3.pool === "me") {
    const bestIntl = intl[0]?.score ?? 0;
    if (
      bestIntl > 0 &&
      s3.story.score > bestIntl &&
      !s3.badges.includes("Top GCC Story")
    )
      s3.badges.push("Top GCC Story");
  }

  return {
    breaking,
    slots: slots.filter((s): s is StackSlot => s !== null),
    slowNews,
  };
}
