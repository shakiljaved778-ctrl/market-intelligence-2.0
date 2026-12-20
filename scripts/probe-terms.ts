/**
 * Read-only check of publishers' feed terms (owner request, 2026-12-17: add
 * free business news feeds). Fetches each terms page once on GitHub Actions
 * and prints the sentences about RSS / feeds / commercial use, so the terms
 * can be read before a source is switched on. Stores nothing, enables nothing.
 */
export {};

const UA = "MizaanBot (+https://www.mizaan.tech/about)";

// Earlier rounds (2026-12-17, runs 50132452720 and the CNBC/NPR round) are
// recorded in content/source-candidates.yaml. This list is the current round.
const TERMS_PAGES: { id: string; url: string; keepScripts?: boolean }[] = [
  // Fund price history (owner, 2026-12-20): may Polygon's free plan be shown
  // on a public, commercial site? Polygon.io may now be "Massive".
  { id: "polygon-terms", url: "https://polygon.io/terms", keepScripts: true },
  { id: "polygon-pricing", url: "https://polygon.io/pricing", keepScripts: true },
  { id: "polygon-legal", url: "https://polygon.io/legal", keepScripts: true },
  { id: "massive-terms", url: "https://massive.com/terms", keepScripts: true },
  { id: "massive-pricing", url: "https://massive.com/pricing", keepScripts: true },
  {
    id: "massive-legal",
    url: "https://massive.com/legal/market-data-terms-of-service",
    keepScripts: true,
  },
];

const KEY =
  /\b(rss|feeds?|syndicat\w*|non-?commercial|personal use|commercial|headlines?|attribution|link back|links? to|display\w*|redistribut\w*|internal use|individual|business|free|basic|licen[cs]e\w*|end of day|history|historical|years?|calls?\/min|per minute|ETFs?|\$\d+)\b/i;

function text(html: string, keepScripts = false): string {
  return (keepScripts ? html.replace(/\\u003c/gi, "<").replace(/\\"/g, '"') : html)
    .replace(keepScripts ? /$^/ : /<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/&quot;|&ldquo;|&rdquo;/g, '"')
    .replace(/\s+/g, " ");
}

async function probeTerms(): Promise<void> {
  for (const p of TERMS_PAGES) {
    console.log(`## ${p.id} — ${p.url}`);
    try {
      const res = await fetch(p.url, {
        headers: { "user-agent": UA, accept: "text/html,*/*" },
        redirect: "follow",
        signal: AbortSignal.timeout(60_000),
      });
      console.log(`HTTP ${res.status} · final ${res.url}`);
      if (!res.ok) {
        console.log("");
        continue;
      }
      const sentences = text(await res.text(), p.keepScripts)
        .split(/(?<=[.!?])\s+/)
        .filter((s) => s.length > 30 && s.length < 600 && KEY.test(s));
      for (const s of [...new Set(sentences)].slice(0, 40))
        console.log(`  > ${s.trim()}`);
    } catch (err) {
      console.log(`fetch failed: ${err instanceof Error ? err.message : String(err)}`);
    }
    console.log("");
  }
}

/**
 * Front page enhancement 8.1 (m3Sharia, 2026-12-18): the issuers' own pages
 * for the Sharia-compliant funds — index, fee, who certifies the fund and
 * whether it still trades — printed for review before anything is shown.
 */
const ISSUER_PAGES: { id: string; url: string }[] = [
  { id: "SPUS", url: "https://www.sp-funds.com/spus/" },
  { id: "SPWO", url: "https://www.sp-funds.com/spwo/" },
  { id: "SPSK", url: "https://www.sp-funds.com/spsk/" },
  { id: "SPRE", url: "https://www.sp-funds.com/spre/" },
  { id: "SPTE", url: "https://www.sp-funds.com/spte/" },
  { id: "HLAL", url: "https://funds.wahed.com/hlal/" },
  { id: "UMMA", url: "https://funds.wahed.com/umma/" },
  { id: "HLAL-alt", url: "https://www.wahedinvest.com/etf/hlal/" },
  { id: "MNZL", url: "https://www.manzilfunds.com/" },
  { id: "MNZL-etc", url: "https://www.etcfunds.com/funds/mnzl" },
];
const FACT =
  /\b(expense ratio|gross|net expense|management fee|index|benchmark|shari'?a|shariah|shari'ah|advis[oe]r|supervisory|board|certif\w*|fatwa|inception|liquidat\w*|closure|ticker|cusip|net assets|aum)\b/i;

async function probeIssuers(): Promise<void> {
  console.log("\n# Sharia fund issuer pages (front page enhancement 8.1)\n");
  for (const p of ISSUER_PAGES) {
    console.log(`## ${p.id} — ${p.url}`);
    try {
      const res = await fetch(p.url, {
        headers: { "user-agent": UA, accept: "text/html,*/*" },
        redirect: "follow",
        signal: AbortSignal.timeout(30_000),
      });
      console.log(`HTTP ${res.status} · final ${res.url}`);
      if (res.ok) {
        const sentences = text(await res.text())
          .split(/(?<=[.!?])\s+|\s{2,}/)
          .filter((s) => s.length > 12 && s.length < 400 && FACT.test(s));
        for (const s of [...new Set(sentences)].slice(0, 45))
          console.log(`  > ${s.trim()}`);
      }
    } catch (err) {
      console.log(`fetch failed: ${err instanceof Error ? err.message : String(err)}`);
    }
    console.log("");
  }
}

probeTerms()
  .then(probeIssuers)
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
