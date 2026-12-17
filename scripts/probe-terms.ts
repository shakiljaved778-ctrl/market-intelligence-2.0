/**
 * Read-only check of publishers' feed terms (owner request, 2026-12-17: add
 * free business news feeds). Fetches each terms page once on GitHub Actions
 * and prints the sentences about RSS / feeds / commercial use, so the terms
 * can be read before a source is switched on. Stores nothing, enables nothing.
 */
export {};

const UA = "MizaanBot (+https://www.mizaan.tech/about)";

// The pages read on 2026-12-17 (run 50132452720) are recorded in
// content/source-candidates.yaml. This list is the current round: CNBC and NPR,
// whose terms the first round could not read.
const TERMS_PAGES: { id: string; url: string; keepScripts?: boolean }[] = [
  // CNBC's RSS page is drawn by JavaScript: keep its script data.
  { id: "cnbc-rss", url: "https://www.cnbc.com/rss-feeds/", keepScripts: true },
  { id: "cnbc-terms", url: "https://www.cnbc.com/nbcuniversal-terms-of-service/" },
  { id: "nbcu-terms", url: "https://www.nbcuniversal.com/terms" },
  { id: "npr-terms", url: "https://www.npr.org/about-npr/179876898/terms-of-use" },
  { id: "npr-rss", url: "https://www.npr.org/rss/" },
  { id: "npr-legal", url: "https://legacy.npr.org/about-npr/179876898/terms-of-use" },
];

const KEY =
  /\b(rss|feeds?|syndicat\w*|non-?commercial|personal use|commercial|headlines?|attribution|link back|links? to)\b/i;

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

probeTerms().catch((err) => {
  console.error(err);
  process.exit(1);
});
