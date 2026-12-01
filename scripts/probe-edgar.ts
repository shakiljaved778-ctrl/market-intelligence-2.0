/**
 * Read-only probe of the SEC EDGAR paths the Wall Street sources would use
 * (owner request, 2026-12-01). Stores nothing, enables nothing; the report is
 * the job log (.github/workflows/probe-sources.yml). It checks:
 *   - robots.txt for the /Archives/ paths;
 *   - the XBRL RSS feed (near-real-time list of filings, 8-Ks included);
 *   - the daily form index: S&P 500 8-Ks and 424B4 final prospectuses;
 *   - a filing's header file (.hdr.sgml): 8-K item numbers and acceptance time.
 */
import { EDGAR_USER_AGENT, dailyIndexUrl } from "@/lib/curation/edgar";
import { parseRobots, pathAllowed } from "@/lib/curation/robots";
import { largeCapByCik } from "@/content/us-large-caps";

async function get(url: string): Promise<{ status: number; text: string } | null> {
  try {
    const res = await fetch(url, {
      headers: { "user-agent": EDGAR_USER_AGENT, accept: "*/*" },
      signal: AbortSignal.timeout(20_000),
    });
    return { status: res.status, text: await res.text() };
  } catch (err) {
    console.log(`  fetch failed: ${err instanceof Error ? err.message : String(err)}`);
    return null;
  }
}

const pause = () => new Promise((r) => setTimeout(r, 250));

async function main(): Promise<void> {
  const robots = await get("https://www.sec.gov/robots.txt");
  const rules = robots && robots.status === 200 ? parseRobots(robots.text) : null;
  for (const p of [
    "/Archives/edgar/xbrlrss.all.xml",
    "/Archives/edgar/usgaap.rss.xml",
    "/Archives/edgar/daily-index/",
    "/Archives/edgar/data/320193/",
    "/cgi-bin/browse-edgar",
  ])
    console.log(
      `robots ${p}: ${rules ? (pathAllowed(rules, p) ? "allowed" : "DISALLOWED") : "no robots.txt"}`,
    );

  for (const feed of ["xbrlrss.all.xml", "usgaap.rss.xml"]) {
    const r = await get(`https://www.sec.gov/Archives/edgar/${feed}`);
    console.log(`\n## ${feed}: HTTP ${r?.status}`);
    if (!r || r.status !== 200) continue;
    const items = r.text.split("<item>").slice(1);
    const forms = new Map<string, number>();
    for (const it of items) {
      const f = it.match(/<edgar:formType>([^<]+)</)?.[1] ?? "?";
      forms.set(f, (forms.get(f) ?? 0) + 1);
    }
    console.log(
      `items: ${items.length}; forms: ${JSON.stringify(Object.fromEntries(forms))}`,
    );
    console.log(`pubDate: ${r.text.match(/<pubDate>([^<]+)</)?.[1]}`);
    const eightK = items.filter((it) => /<edgar:formType>8-K</.test(it)).slice(0, 3);
    for (const it of eightK)
      console.log(`  8-K item: ${it.replace(/\s+/g, " ").slice(0, 900)}`);
  }

  // The latest daily form index (weekends and the current day may be absent).
  let idx: { day: string; text: string } | null = null;
  for (let back = 0; back < 6 && !idx; back += 1) {
    const url = dailyIndexUrl(new Date(Date.now() - back * 86_400_000));
    const r = await get(url);
    console.log(`\nindex ${url}: HTTP ${r?.status}`);
    if (r && r.status === 200) idx = { day: url, text: r.text };
    await pause();
  }
  if (!idx) return;
  const rows = idx.text.split(/\r?\n/);
  const re =
    /^(\S+(?: \S+)?)\s{2,}(.+?)\s{2,}(\d{1,10})\s{2,}(\d{8})\s{2,}(edgar\/data\/\S+\.txt)\s*$/;
  const parsed = rows
    .map((l) => re.exec(l))
    .filter((m): m is RegExpExecArray => m !== null);
  const count = (f: string) => parsed.filter((m) => m[1] === f).length;
  console.log(
    `rows parsed: ${parsed.length}; 8-K ${count("8-K")}; 424B4 ${count("424B4")}; S-1 ${count("S-1")}`,
  );
  const large = parsed.filter((m) => m[1] === "8-K" && largeCapByCik(Number(m[3])));
  console.log(`S&P 500 8-Ks that day: ${large.length}`);
  for (const m of parsed.filter((x) => x[1] === "424B4").slice(0, 8))
    console.log(`  424B4: ${m[2]} (${m[3]})`);

  for (const m of large.slice(0, 4)) {
    const file = m[5] as string;
    const acc = file
      .split("/")
      .pop()!
      .replace(/\.txt$/, "");
    const base = `https://www.sec.gov/Archives/edgar/data/${m[3]}/${acc.replace(/-/g, "")}`;
    console.log(`\n## ${m[2]} (${largeCapByCik(Number(m[3]))?.[0]}) ${acc}`);
    for (const path of [
      `${acc}.hdr.sgml`,
      `${acc}-index-headers.html`,
      `${acc}-index.htm`,
    ]) {
      await pause();
      const r = await get(`${base}/${path}`);
      if (!r) continue;
      const items = [...r.text.matchAll(/<ITEMS>\s*([0-9.]+)/g)].map((x) => x[1]);
      const itemsHtml = [...r.text.matchAll(/Item\s+(\d\.\d\d)/g)].map((x) => x[1]);
      const accepted = r.text.match(/<ACCEPTANCE-DATETIME>\s*(\d{14})/)?.[1];
      console.log(
        `  ${path}: HTTP ${r.status}, ${r.text.length} bytes, ITEMS ${JSON.stringify(items)}, html items ${JSON.stringify([...new Set(itemsHtml)])}, accepted ${accepted ?? "-"}`,
      );
      if (path.endsWith(".hdr.sgml"))
        console.log(`  head: ${r.text.slice(0, 700).replace(/\s+/g, " ")}`);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
