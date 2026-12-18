/**
 * READ-ONLY replay for the Mizaan 2.0 acceptance checks (master prompt §5):
 * rebuilds the homepage for each of the last 7 days (08:00 Doha) from the
 * stored stories with the Workstream 1 and 2 layers on, and prints:
 *
 *   - Top 5 average materiality, before and after the gates;
 *   - off-topic (non-financial) items in the finance blocks;
 *   - AI sentences the validator and claim check remove, and what remains;
 *   - a 100-story label sample for the owner's hand review (label precision).
 *
 * Calls no model and writes nothing to the database. Run by
 * .github/workflows/m2-replay.yml.
 */
import { isFinancialSection } from "@/lib/curation/section";
import { buildHomeV2 } from "@/lib/news/home-v2";
import { materiality } from "@/lib/news/materiality";
import { readCluster, readWire, type WireCluster } from "@/lib/news/read";
import { validateAiText } from "@/lib/news/ai-validator";
import { storyTier, supportedOnly } from "@/lib/news/tiers";
import { checkedKind, wallStreetKind, KIND_LABELS } from "@/lib/news/wall-street";
import { getQuotes } from "@/lib/market/service";

const DAY = 86_400_000;
const avg = (xs: number[]) =>
  xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;

async function main(): Promise<void> {
  // Flags are read when each layer runs, so setting them here is enough.
  process.env.NEXT_PUBLIC_FLAG_M2_WS1 = "1";
  process.env.NEXT_PUBLIC_FLAG_M2_WS2 = "1";
  const wire = await readWire();
  console.log(`stored stories on the wire: ${wire.length}`);
  // Today's stored moves (history is not replayed: earlier days score their
  // market part as 0, so their numbers are a floor).
  const quotes = await getQuotes([...new Set(wire.flatMap((c) => c.tickers))]);
  const moves = new Map<string, number>();
  for (const [sym, q] of quotes)
    if (q.value && !q.demo) moves.set(sym, q.value.changePct);
  const today = new Date();
  today.setUTCHours(5, 0, 0, 0); // 08:00 Doha

  console.log("\n== Homepage replay (last 7 days, 08:00 Doha) ==");
  console.log(
    "day         | top5 avg (gated) | top5 count | raw top5 avg | off-topic in finance blocks",
  );
  const gatedAvgs: number[] = [];
  let offTopicTotal = 0;
  for (let d = 6; d >= 0; d--) {
    const now = today.getTime() - d * DAY;
    const pool = wire.filter((c) => {
      const t = Date.parse(c.eventTime);
      return t <= now && t > now - 7 * DAY;
    });
    const dayMoves = d === 0 ? moves : new Map<string, number>();
    const score = (c: WireCluster) => materiality(c, { now, moves: dayMoves }).score;
    const home = buildHomeV2(pool, { now, movers: dayMoves });
    // Top 5 = the Top stories that passed the gate (the lead is reported
    // separately; "Also today" fill is counted apart).
    const top5 = home.top.filter((c) => !home.topFill.has(c.slug)).slice(0, 5);
    const fill = home.top.filter((c) => home.topFill.has(c.slug));
    const raw5 = [...pool]
      .filter((c) => now - Date.parse(c.eventTime) <= DAY)
      .sort((a, b) => b.importanceScore - a.importanceScore)
      .slice(0, 5);
    const finance = [
      ...(home.lead ? [home.lead] : []),
      ...top5,
      ...fill,
      ...home.regions.flatMap((r) => [...r.stories, ...(r.fill ?? [])]),
      ...home.trending,
    ];
    const offTopic = finance.filter((c) => !isFinancialSection(c.section));
    offTopicTotal += offTopic.length;
    const g = avg(top5.map(score));
    if (top5.length > 0) gatedAvgs.push(g);
    console.log(
      `${new Date(now).toISOString().slice(0, 10)}  | ${g.toFixed(1).padStart(16)} | ${String(top5.length).padStart(10)} | ${avg(raw5.map(score)).toFixed(1).padStart(12)} | ${offTopic.length}`,
    );
    console.log(
      `   lead: ${home.lead ? `${score(home.lead)} · ${home.lead.title}` : "none"}; also-today fill: ${fill.map(score).join(", ") || "none"}; best scores that day: ${[
        ...pool,
      ]
        .filter(
          (c) => now - Date.parse(c.eventTime) <= DAY && isFinancialSection(c.section),
        )
        .map(score)
        .sort((a, b) => b - a)
        .slice(0, 5)
        .join(", ")}`,
    );
    for (const c of offTopic) console.log(`   off-topic: [${c.section}] ${c.title}`);
  }
  console.log(
    `7-day Top 5 average materiality: ${avg(gatedAvgs).toFixed(1)} (target ≥ 60); off-topic items: ${offTopicTotal} (target 0)`,
  );

  console.log("\n== AI text checks (latest 40 stories with an AI article) ==");
  let removedVoices = 0;
  let removedClaims = 0;
  let weekdayFixes = 0;
  let remaining = 0;
  let checked = 0;
  const tiers = { 1: 0, 2: 0, 3: 0 } as Record<number, number>;
  for (const c of wire.slice(0, 120)) {
    if (checked >= 40) break;
    const detail = await readCluster(c.slug);
    if (!detail?.body) continue;
    checked++;
    const sources = detail.members.flatMap((m) => [m.headline, m.dek ?? ""]);
    const v = validateAiText({
      md: detail.body.md,
      sourceTexts: sources,
      eventTime: c.eventTime,
    });
    const s = supportedOnly(v.md, sources);
    removedVoices += v.removed.length;
    weekdayFixes += v.corrected.length;
    removedClaims += s.removed.length;
    // After both layers, nothing unsupported is left by construction; re-check.
    const again = supportedOnly(s.md, sources);
    const againV = validateAiText({
      md: s.md,
      sourceTexts: sources,
      eventTime: c.eventTime,
    });
    remaining += again.removed.length + againV.removed.length;
    tiers[storyTier(c.sourceCount, materiality(c, { now: Date.now() }).score)]!++;
  }
  console.log(
    `articles checked: ${checked}; unattributed-voice sentences removed: ${removedVoices}; unsupported-figure sentences removed: ${removedClaims}; weekdays corrected: ${weekdayFixes}; unsupported sentences remaining: ${remaining} (target 0)`,
  );
  console.log(
    `tiers of those stories: T1 ${tiers[1]} · T2 ${tiers[2]} · T3 ${tiers[3]}`,
  );

  console.log(
    "\n== Label sample for hand review (100 stories; mark each label right or wrong) ==",
  );
  let n = 0;
  for (const c of wire) {
    if (n >= 100) break;
    const raw = wallStreetKind(c);
    if (!raw) continue;
    const kind = checkedKind(c, raw);
    n++;
    console.log(
      `${String(n).padStart(3)}. ${kind ? KIND_LABELS[kind] : "(no label)"} | was: ${KIND_LABELS[raw]} | ${c.sourceTitle ?? c.title}`,
    );
  }
  if (n < 100)
    console.log(`(only ${n} stories carried a Wall Street label in the stored window)`);
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
