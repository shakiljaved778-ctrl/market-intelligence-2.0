/**
 * Read-only check of publishers' feed terms (owner request, 2026-12-17: add
 * free business news feeds). Fetches each terms page once on GitHub Actions
 * and prints the sentences about RSS / feeds / commercial use, so the terms
 * can be read before a source is switched on. Stores nothing, enables nothing.
 */
export {};

const UA = "MizaanBot (+https://www.mizaan.tech/about)";

const TERMS_PAGES: { id: string; url: string }[] = [
  { id: "bbc", url: "https://www.bbc.co.uk/news/10628494" },
  {
    id: "bbc-terms",
    url: "https://www.bbc.co.uk/usingthebbc/terms/can-i-share-things-from-the-bbc/",
  },
  { id: "guardian-feeds", url: "https://www.theguardian.com/help/feeds" },
  { id: "guardian-terms", url: "https://www.theguardian.com/help/terms-of-service" },
  { id: "npr-terms", url: "https://www.npr.org/about-npr/179876898/terms-of-use" },
  { id: "cnbc-rss", url: "https://www.cnbc.com/rss-feeds/" },
  { id: "marketwatch-rss", url: "https://www.marketwatch.com/site/rss" },
  { id: "nasdaq-rss", url: "https://www.nasdaq.com/nasdaq-RSS-Feeds" },
  { id: "globenewswire-rss", url: "https://www.globenewswire.com/rss/list" },
  { id: "globenewswire-terms", url: "https://www.globenewswire.com/terms-of-use" },
  { id: "crunchbase-terms", url: "https://about.crunchbase.com/terms-of-service/" },
  { id: "imf-terms", url: "https://www.imf.org/en/About/copyright-and-terms" },
  {
    id: "yahoo-terms",
    url: "https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html",
  },
];

const KEY =
  /\b(rss|feeds?|syndicat\w*|non-?commercial|personal use|commercial|headlines?|attribution|link back|links? to)\b/i;

function text(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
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
        signal: AbortSignal.timeout(20_000),
      });
      console.log(`HTTP ${res.status} · final ${res.url}`);
      if (!res.ok) {
        console.log("");
        continue;
      }
      const sentences = text(await res.text())
        .split(/(?<=[.!?])\s+/)
        .filter((s) => s.length > 30 && s.length < 600 && KEY.test(s));
      for (const s of [...new Set(sentences)].slice(0, 14))
        console.log(`  > ${s.trim()}`);
    } catch (err) {
      console.log(`fetch failed: ${err instanceof Error ? err.message : String(err)}`);
    }
    console.log("");
  }
}

probeTerms().catch((err) => {
  console.error(err);
  process.exit(1);
});
