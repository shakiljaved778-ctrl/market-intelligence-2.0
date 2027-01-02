/**
 * READ-ONLY replay for the 2 Jan 2027 upgrade brief, Workstream A ("Done
 * when": old and new top 6 side by side over the last 7 days). Reads the
 * production database through readWire; writes nothing, calls no model and
 * no paid provider. Approximate: a story enters the pool at its event time,
 * and its reports count for traction only up to the replay time.
 *
 *   pnpm exec tsx scripts/front-page-replay.ts
 */
import { REPO_SWITCHES } from "@/content/flags";
import { loadSources } from "@/lib/curation/config";
import { buildHomeV2 } from "@/lib/news/home-v2";
import { pickFeatured } from "@/lib/news/featured";
import { FRONT_PAGE_CONFIG, frontPageVerdict } from "@/lib/news/front-page";
import { readWire, type WireCluster } from "@/lib/news/read";

const log = (s = "") => console.log(s);
const clip = (s: string | null | undefined, n = 90) =>
  (s ?? "").replace(/\s+/g, " ").replace(/\|/g, "/").slice(0, n);
const GATE = "NEXT_PUBLIC_FLAG_FRONT_PAGE_GATE";
// The switch is also on in content/flags.ts now; toggle both.
function setGate(on: boolean): void {
  REPO_SWITCHES.frontPageGate = on;
  if (on) process.env[GATE] = "1";
  else delete process.env[GATE];
}

function asOf(wire: WireCluster[], t: number): WireCluster[] {
  return wire
    .filter((c) => (Date.parse(c.eventTime) || 0) <= t)
    .map((c) => ({
      ...c,
      reports: (c.reports ?? []).filter((r) => (Date.parse(r.at) || 0) <= t),
    }));
}

function top6(pool: WireCluster[], t: number, tiers: Record<string, string>) {
  const home = buildHomeV2(pool, {
    now: t,
    featured: pickFeatured(pool),
    sourceKinds: tiers,
  });
  return {
    home,
    list: [home.lead, ...home.top].filter((x): x is WireCluster => !!x).slice(0, 6),
  };
}

const NOISE =
  /^(nasa-news|rbi-press|qna-sport-local|qna-sport-international|mit-news)$/;

async function main(): Promise<void> {
  if (!process.env.POSTGRES_URL) throw new Error("POSTGRES_URL is not set");
  const tiers: Record<string, string> = {};
  for (const s of loadSources()) tiers[s.id] = s.tier;

  setGate(false);
  const oldWire = await readWire();
  setGate(true);
  const newWire = await readWire();
  log(`wire stories read: ${oldWire.length} (old) / ${newWire.length} (new)`);

  const today = new Date();
  const times: number[] = [];
  for (let d = 7; d >= 0; d -= 1)
    times.push(
      Date.UTC(
        today.getUTCFullYear(),
        today.getUTCMonth(),
        today.getUTCDate() - d,
        5,
        36,
      ),
    );

  let noiseOld = 0;
  let noiseNew = 0;
  let sizeNew = 0;
  for (const t of times) {
    if (t > Date.now()) continue;
    setGate(false);
    const before = top6(asOf(oldWire, t), t, tiers).list;
    setGate(true);
    const afterHome = top6(asOf(newWire, t), t, tiers);
    const after = afterHome.list;
    sizeNew += after.length;
    const label = afterHome.home.lead
      ? afterHome.home.leadLabels.get(afterHome.home.lead.slug)
      : undefined;
    log(`\n### ${new Date(t).toISOString().slice(0, 16)}Z (08:36 Doha)`);
    log("| # | Before (live rules) | After (front-page gate) |");
    log("|---|---|---|");
    for (let i = 0; i < 6; i += 1) {
      const b = before[i];
      const a = after[i];
      const fmt = (c: WireCluster | undefined) =>
        c
          ? `${clip(c.title, 70)} · ${c.region} · ${(c.sourceIds ?? []).length} src`
          : "—";
      log(
        `| ${i + 1} | ${fmt(b)} | ${fmt(a)}${i === 0 && label ? ` (${label})` : ""} |`,
      );
    }
    for (const c of before)
      if ((c.sourceIds ?? []).every((s) => NOISE.test(s))) noiseOld += 1;
    for (const c of after)
      if ((c.sourceIds ?? []).every((s) => NOISE.test(s))) noiseNew += 1;
  }
  log(
    `\nNASA / routine RBI / local-sport items in the top 6, all replays: before ${noiseOld}, after ${noiseNew}`,
  );
  log(
    `Average number of Top stories after the gate: ${(sizeNew / times.length).toFixed(1)}`,
  );

  // Variant for the owner's decision: the same rules with ONE source enough
  // (the brief's bar is two; this only shows what that bar costs today).
  FRONT_PAGE_CONFIG.minIndependentSources = 1;
  let sizeVariant = 0;
  log("\n## Variant: same gate, one source enough (NOT the brief's rule)");
  for (const t of times) {
    if (t > Date.now()) continue;
    setGate(true);
    const v = top6(asOf(newWire, t), t, tiers).list;
    sizeVariant += v.length;
    {
      const inTop = new Set(v.map((c) => c.slug));
      const pool = asOf(newWire, t).filter(
        (c) => t - (Date.parse(c.eventTime) || 0) <= 72 * 3_600_000,
      );
      const eligible = pool.filter((c) => frontPageVerdict(c, tiers).eligible);
      log(
        `eligible in the last 72 h: ${eligible.length}; left for Editor's Picks after Top stories: ${eligible.filter((c) => !inTop.has(c.slug)).length}`,
      );
    }
    log(`\n### ${new Date(t).toISOString().slice(0, 16)}Z`);
    v.forEach((c, i) =>
      log(
        `${i + 1}. ${clip(c.title, 80)} · ${c.region} · ${(c.sourceIds ?? []).join(",")}`,
      ),
    );
    if (v.length === 0) log("(none)");
  }
  log(
    `Average number of Top stories, one-source variant: ${(sizeVariant / times.length).toFixed(1)}`,
  );
  FRONT_PAGE_CONFIG.minIndependentSources = 2;

  // Block sizes right now, switch off vs on (is a missing block the switch?).
  {
    const t = Date.now();
    for (const on of [false, true]) {
      setGate(on);
      const wire = on ? newWire : oldWire;
      const home = buildHomeV2(wire, {
        now: t,
        featured: pickFeatured(wire),
        sourceKinds: tiers,
      });
      log(
        `\nNOW, switch ${on ? "ON" : "OFF"}: lead ${home.lead ? 1 : 0}, top ${home.top.length}, wallStreet ${home.wallStreet.length}, regions ${home.regions.map((r) => `${r.rail.id}:${r.stories.length}`).join(" ")}, sectors ${home.sectors.map((r) => `${r.rail.id}:${r.stories.length}`).join(" ")}, deals ${home.deals.map((r) => r.stories.length).join("/")}, trending ${home.trending.length}`,
      );
      log(
        `  top: ${[home.lead, ...home.top]
          .filter(Boolean)
          .map((c) => clip(c!.title, 50))
          .join(" | ")}`,
      );
      log(
        `  wallStreet: ${home.wallStreet.map((p) => clip(p.cluster.title, 50)).join(" | ")}`,
      );
    }
  }

  // The 1 Jan check from the brief: where the market's stories stood.
  const jan1 = Date.UTC(2027, 0, 1, 5, 36);
  const pool = asOf(newWire, jan1);
  log("\n## 1 Jan 2027, 08:36 Doha: the market's stories and the filler");
  const probes: [string, RegExp][] = [
    [
      "US market close / S&P 500 year",
      /\b(Wall Street|US stocks|S&P 500|Dow|Nasdaq)\b.*\b(close|end|final|year|session|20\d\d)\b/i,
    ],
    ["Oil / Iran", /\b(oil|Brent|crude)\b.*\bIran\b|\bIran\b.*\b(oil|Brent|crude)\b/i],
    ["Dollar / Fed", /\bdollar\b/i],
    ["Canada car tariffs", /\btariffs?\b.*\bCanad/i],
    ["Metal tariff / copper", /\bcopper\b|\brefined metal\b/i],
    ["China growth", /\bChina\b.*\b(growth|GDP)\b/i],
    ["US chip limits", /\bchips?\b.*\b(China|Chinese)\b.*\b(limit|curb|restrict)/i],
    [
      "Fed minutes",
      /\bminutes\b.*\b(Federal Open Market|FOMC|Fed)\b|\bFOMC\b.*\bminutes\b/i,
    ],
    ["Jobs report week ahead", /\bjobs report\b|\bpayrolls\b/i],
    ["RxWellness", /RxWellness/i],
    ["French car sales", /car sales in France/i],
  ];
  const recent = pool.filter(
    (c) => jan1 - (Date.parse(c.eventTime) || 0) <= 72 * 3_600_000,
  );
  setGate(true);
  const sel = top6(pool, jan1, tiers).list.map((c) => c.slug);
  for (const [name, re] of probes) {
    const hits = recent.filter((c) =>
      re.test(`${c.sourceTitle ?? c.title} ${c.dek ?? ""}`),
    );
    if (hits.length === 0) {
      log(`- ${name}: not ingested`);
      continue;
    }
    for (const c of hits.slice(0, 2)) {
      const v = frontPageVerdict(c, tiers);
      const rank = sel.indexOf(c.slug);
      log(
        `- ${name}: "${clip(c.sourceTitle ?? c.title, 80)}" · ${(c.sourceIds ?? []).join(",")} · ${
          v.eligible ? `eligible (${v.cls})` : `not eligible: ${v.reason}`
        }${rank >= 0 ? ` · Top stories #${rank + 1}` : ""}`,
      );
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
