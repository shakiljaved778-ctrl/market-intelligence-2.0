/**
 * READ-ONLY audit for the 2 Jan 2027 upgrade brief (docs/upgrade-audit.md).
 * Reads the production database and public pages; writes nothing, calls no
 * model or paid provider. Probe branch only (audit/upgrade-2027-01).
 */
import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { loadSources } from "@/lib/curation/config";
import { buildHomeV2 } from "@/lib/news/home-v2";
import { pickFeatured } from "@/lib/news/featured";
import { readWire, readCluster, type WireCluster } from "@/lib/news/read";
import { relatedStories } from "@/lib/news/related";

const log = (s = "") => console.log(s);
const clip = (s: string | null | undefined, n = 110) =>
  (s ?? "").replace(/\s+/g, " ").replace(/\|/g, "/").slice(0, n);

async function feeds(): Promise<void> {
  const db = getDb();
  if (!db) throw new Error("no db");
  log("## A1 feeds (sources table + last 7 days)");
  const rows = await db.execute(sql`
    select s.slug, s.name, s.region, s.tier, s.active, s.last_fetched_at, s.failure_count,
      count(a.id) filter (where a.published_at > now() - interval '7 days') as n7,
      count(a.id) filter (where a.published_at > now() - interval '7 days' and a.status = 'clustered') as c7
    from sources s left join articles a on a.source_id = s.id
    group by s.id order by n7 desc, s.slug`);
  log(
    "| slug | region | tier | active | last fetch | fails | items 7d | clustered 7d |",
  );
  for (const r of rows as unknown as Record<string, unknown>[])
    log(
      `| ${r.slug} | ${r.region ?? ""} | ${r.tier} | ${r.active} | ${r.last_fetched_at ? new Date(String(r.last_fetched_at)).toISOString().slice(0, 16) : "never"} | ${r.failure_count} | ${r.n7} | ${r.c7} |`,
    );
}

async function homepageReplay(wire: WireCluster[]): Promise<void> {
  log(
    "\n## A1/A7 homepage replay, last 7 days at 05:36 UTC (08:36 Doha) — approximate",
  );
  const tiers: Record<string, string> = {};
  for (const s of loadSources()) tiers[s.id] = s.tier;
  const reached: Record<string, number> = {};
  const today = new Date();
  for (let d = 6; d >= 0; d -= 1) {
    const t = Date.UTC(
      today.getUTCFullYear(),
      today.getUTCMonth(),
      today.getUTCDate() - d,
      5,
      36,
    );
    const pool = wire.filter((c) => (Date.parse(c.eventTime) || 0) <= t);
    const home = buildHomeV2(pool, {
      now: t,
      featured: pickFeatured(pool),
      sourceKinds: tiers,
    });
    const top = [home.lead, ...home.top].filter((x): x is WireCluster => !!x);
    log(`\n### ${new Date(t).toISOString().slice(0, 16)}Z`);
    for (const c of top) {
      log(
        `- ${c.importanceScore} | ${clip(c.title, 90)} | ${c.region} | ${(c.sourceIds ?? []).join(",")}`,
      );
      for (const s of c.sourceIds ?? []) reached[s] = (reached[s] ?? 0) + 1;
    }
  }
  log("\nTop-stories places by source over the 7 replays:");
  for (const [s, n] of Object.entries(reached).sort((a, b) => b[1] - a[1]))
    log(`- ${s}: ${n}`);
}

async function topWire(wire: WireCluster[]): Promise<void> {
  log("\n## 3.2 first 30 wire stories by stored importance (last 48 h)");
  const recent = wire
    .filter((c) => Date.now() - (Date.parse(c.eventTime) || 0) < 48 * 3_600_000)
    .sort((a, b) => b.importanceScore - a.importanceScore)
    .slice(0, 30);
  for (const c of recent)
    log(
      `- ${c.importanceScore} | srcs ${c.sourceCount} | ${c.section} | ${clip(c.title, 80)} | ${(c.sourceIds ?? []).join(",")}`,
    );
}

async function marketStories(): Promise<void> {
  const db = getDb()!;
  log(
    "\n## 3.1 were the market-moving stories of 31 Dec – 1 Jan ingested? (articles, any source)",
  );
  const probes: [string, string][] = [
    [
      "US stocks / S&P 500 year-end",
      "(s&p 500|wall street|stocks (end|close|fall|slip)|dow jones|nasdaq)",
    ],
    ["Oil / Treasury yields / Iran", "(oil|brent|crude|iran)"],
    ["Dollar / Fed rate rise", "(dollar|greenback)"],
    ["US tariffs on Canadian cars", "(tariff.*(canad|car|auto)|canad.*tariff)"],
    ["Refined metal tariff / copper", "(copper|refined metal)"],
    ["China growth 4.6%", "(china.*(growth|gdp|economy)|4\\.6)"],
    ["US chip limits on China", "(chip|semiconductor).*(china|export)"],
    ["Fed December minutes", "(fomc|minutes of the federal|fed minutes)"],
    ["Week ahead / jobs report", "(jobs report|payroll|week ahead)"],
  ];
  for (const [label, re] of probes) {
    const rows = await db.execute(sql`
      select a.headline, s.slug, a.published_at from articles a join sources s on s.id = a.source_id
      where a.published_at between '2026-12-30T00:00:00Z' and '2027-01-02T12:00:00Z'
        and a.headline ~* ${re}
      order by a.published_at desc limit 6`);
    const list = rows as unknown as {
      headline: string;
      slug: string;
      published_at: string;
    }[];
    log(`\n### ${label}: ${list.length ? `${list.length} shown` : "NONE"}`);
    for (const r of list)
      log(
        `- ${new Date(r.published_at).toISOString().slice(0, 16)} | ${r.slug} | ${clip(r.headline, 100)}`,
      );
  }
}

async function defects(wire: WireCluster[]): Promise<void> {
  log("\n## 3.2 items 5–8");
  const find = (re: RegExp) => wire.filter((c) => re.test(c.sourceTitle ?? c.title));
  for (const c of find(/minutes of the federal open market committee/i)) {
    const d = await readCluster(c.slug);
    log(
      `\n### FOMC minutes cluster ${c.slug} (srcs ${c.sourceCount}, section ${c.section})`,
    );
    for (const m of d?.members ?? [])
      log(`- member: ${m.sourceName} | ${clip(m.headline, 100)}`);
    log(`- brief starts: ${clip(JSON.stringify(d?.body ?? ""), 200)}`);
  }
  for (const c of wire
    .filter(
      (x) =>
        /gold/i.test(x.sourceTitle ?? x.title) &&
        /qatar/i.test(x.sourceTitle ?? x.title),
    )
    .slice(0, 3)) {
    log(
      `\n### Gold/Qatar ${c.slug}: tickers ${(c.tickers ?? []).join(",")} | entities ${(c.entities ?? []).join(",")} | topics ${(c.topics ?? []).join(",")}`,
    );
    const d = await readCluster(c.slug);
    const brief = JSON.stringify(d?.body ?? "");
    const i = brief.search(/QNB/);
    log(
      `- brief near QNB: ${i >= 0 ? clip(brief.slice(Math.max(0, i - 120), i + 120), 260) : "(no QNB mention)"}`,
    );
    log(
      `- related: ${relatedStories(c, wire)
        .map((r) => `${clip(r.title, 60)} [${r.section}]`)
        .join(" ; ")}`,
    );
  }
  for (const c of find(/pudu/i))
    log(
      `\n### Pudu ${c.slug} | ${c.section} | ${clip(c.sourceTitle ?? c.title, 100)} | srcs ${(c.sourceIds ?? []).join(",")}`,
    );
}

async function images(wire: WireCluster[]): Promise<void> {
  log("\n## B1 images on the latest 200 stories");
  const latest = [...wire]
    .sort((a, b) => (Date.parse(b.eventTime) || 0) - (Date.parse(a.eventTime) || 0))
    .slice(0, 200);
  const kinds: Record<string, number> = {};
  const hosts: Record<string, number> = {};
  const bad: string[] = [];
  let checked = 0;
  for (const c of latest) {
    const k = c.imageKind ?? (c.imageUrl ? "photo" : "art");
    kinds[k] = (kinds[k] ?? 0) + 1;
    if (!c.imageUrl || c.imageUrl.startsWith("/")) continue;
    let host = "?";
    try {
      host = new URL(c.imageUrl).hostname;
    } catch {
      /* keep ? */
    }
    hosts[host] = (hosts[host] ?? 0) + 1;
    checked += 1;
    try {
      const res = await fetch(c.imageUrl, {
        method: "GET",
        headers: { range: "bytes=0-1023" },
        signal: AbortSignal.timeout(15_000),
      });
      const ct = res.headers.get("content-type") ?? "";
      if (!(res.ok || res.status === 206) || !ct.startsWith("image/"))
        bad.push(
          `${res.status} ${ct} ${c.imageUrl.slice(0, 120)} (${clip(c.title, 50)})`,
        );
    } catch (err) {
      bad.push(
        `ERR ${err instanceof Error ? err.message : String(err)} ${c.imageUrl.slice(0, 120)}`,
      );
    }
  }
  log(`kinds: ${JSON.stringify(kinds)}`);
  log(`hosts: ${JSON.stringify(hosts)}`);
  log(`remote images checked: ${checked}; failed: ${bad.length}`);
  for (const b of bad.slice(0, 40)) log(`- ${b}`);
}

const PAGES: [string, string][] = [
  ["finnhub-terms", "https://finnhub.io/terms-of-service"],
  ["finnhub-pricing", "https://finnhub.io/pricing"],
  ["fmp-terms", "https://site.financialmodelingprep.com/terms-of-service"],
  ["fmp-pricing", "https://site.financialmodelingprep.com/developer/docs/pricing"],
  ["eodhd-terms", "https://eodhd.com/financial-apis/terms-conditions"],
  ["alphavantage-terms", "https://www.alphavantage.co/terms_of_service/"],
  ["coingecko-api-terms", "https://www.coingecko.com/en/api_terms"],
  ["frankfurter", "https://frankfurter.dev/"],
  ["fred-terms", "https://fred.stlouisfed.org/docs/api/terms_of_use.html"],
  ["pexels-license", "https://www.pexels.com/license/"],
  ["pexels-api-terms", "https://www.pexels.com/api/documentation/"],
  ["gdelt-terms", "https://www.gdeltproject.org/about.html"],
  [
    "lemonsqueezy-countries",
    "https://docs.lemonsqueezy.com/help/getting-started/supported-countries",
  ],
  ["adsense-policies", "https://support.google.com/adsense/answer/48182"],
];
const KEY =
  /\b(commercial|non-?commercial|personal|redistribut\w*|display\w*|attribution|credit|licen[cs]\w*|internal use|qatar|automatically generated|free plan|free tier)\b/i;

async function terms(): Promise<void> {
  log("\n## C0 terms pages (sentences with licence keywords)");
  for (const [id, url] of PAGES) {
    log(`\n### ${id} — ${url}`);
    try {
      const res = await fetch(url, {
        headers: { "user-agent": "MizaanBot (+https://www.mizaan.tech/about)" },
        redirect: "follow",
        signal: AbortSignal.timeout(30_000),
      });
      log(`HTTP ${res.status} · ${res.url}`);
      if (!res.ok) continue;
      const text = (await res.text())
        .replace(/\\u003c/gi, "<")
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;|&#160;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&#39;|&rsquo;/g, "'")
        .replace(/\s+/g, " ");
      const sents = [
        ...new Set(
          text
            .split(/(?<=[.!?])\s+/)
            .filter((s) => s.length > 30 && s.length < 500 && KEY.test(s)),
        ),
      ];
      for (const s of sents.slice(0, 14)) log(`  > ${s.trim()}`);
    } catch (err) {
      log(`fetch failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}

const FEEDS: [string, string][] = [
  ["wsj-markets", "https://feeds.a.dj.com/rss/RSSMarketsMain.xml"],
  ["marketwatch-top", "https://feeds.content.dowjones.io/public/rss/mw_topstories"],
  ["cnbc-markets", "https://www.cnbc.com/id/15839069/device/rss/rss.html"],
  ["ft-markets", "https://www.ft.com/markets?format=rss"],
  ["financialexpress-market", "https://www.financialexpress.com/market/feed/"],
  [
    "economictimes-markets",
    "https://economictimes.indiatimes.com/markets/rssfeeds/1977021501.cms",
  ],
  ["fed-press-all", "https://www.federalreserve.gov/feeds/press_all.xml"],
  ["treasury-press", "https://home.treasury.gov/news/press-releases/feed"],
  [
    "ustr-press",
    "https://ustr.gov/about-us/policy-offices/press-office/press-releases/feed",
  ],
  ["whitehouse-news", "https://www.whitehouse.gov/news/feed/"],
  ["bls-latest", "https://www.bls.gov/feed/bls_latest.rss"],
  ["bea-news", "https://apps.bea.gov/rss/rss.xml"],
  ["eia-today", "https://www.eia.gov/rss/todayinenergy.xml"],
  ["imf-news", "https://www.imf.org/en/News/RSS?Language=ENG"],
  ["boj-whatsnew", "https://www.boj.or.jp/en/rss/whatsnew.xml"],
  ["opec-press", "https://www.opec.org/opec_web/en/press_room/28.htm"],
  ["nasdaq-markets", "https://www.nasdaq.com/feed/rssoutbound?category=Markets"],
];

async function feedProbe(): Promise<void> {
  log("\n## A2 candidate feeds (status, items, newest item)");
  for (const [id, url] of FEEDS) {
    try {
      const res = await fetch(url, {
        headers: {
          "user-agent": "MizaanBot (+https://www.mizaan.tech/about)",
          accept: "application/rss+xml,application/xml,text/xml,*/*",
        },
        redirect: "follow",
        signal: AbortSignal.timeout(20_000),
      });
      const body = res.ok ? await res.text() : "";
      const items = (body.match(/<item[\s>]|<entry[\s>]/g) ?? []).length;
      const dates = [...body.matchAll(/<(pubDate|updated|dc:date)>([^<]+)</g)]
        .map((m) => Date.parse(m[2]!))
        .filter(Number.isFinite);
      const newest = dates.length
        ? new Date(Math.max(...dates)).toISOString().slice(0, 16)
        : "—";
      const first = clip(
        (body.match(/<item[\s\S]*?<title>(?:<!\[CDATA\[)?([^<\]]+)/) ?? [])[1] ?? "",
        80,
      );
      log(
        `- ${id}: HTTP ${res.status} · ${items} items · newest ${newest} · "${first}"`,
      );
    } catch (err) {
      log(`- ${id}: fetch failed ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  log("\n## A2 GDELT DOC API");
  for (const q of [
    '"Federal Reserve" sourcelang:english',
    "(tariff OR tariffs) sourcelang:english",
  ]) {
    const url = `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(q)}&mode=artlist&format=json&maxrecords=10&timespan=24h`;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      const txt = await res.text();
      let n = "?";
      try {
        n = String((JSON.parse(txt) as { articles?: unknown[] }).articles?.length ?? 0);
      } catch {
        n = `non-JSON: ${clip(txt, 120)}`;
      }
      log(`- ${q}: HTTP ${res.status} · articles ${n}`);
    } catch (err) {
      log(`- ${q}: fetch failed ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}

async function main(): Promise<void> {
  const part = process.argv[2] ?? "all";
  if (part === "web") {
    await feedProbe();
    await terms();
    return;
  }
  if (!process.env.POSTGRES_URL) throw new Error("POSTGRES_URL is not set");
  await feeds();
  const wire = await readWire();
  log(`\nwire stories read: ${wire.length}`);
  await topWire(wire);
  await homepageReplay(wire);
  await marketStories();
  await defects(wire);
  await images(wire);
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
