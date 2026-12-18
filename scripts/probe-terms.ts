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
  // Front page enhancement 6.3 (2026-12-18): terms of the AI and chip
  // newsrooms and regulators probed for the Tech & AI block.
  { id: "openai-terms", url: "https://openai.com/policies/row-terms-of-use/" },
  { id: "anthropic-terms", url: "https://www.anthropic.com/legal/website-terms" },
  { id: "google-terms", url: "https://policies.google.com/terms" },
  { id: "microsoft-terms", url: "https://www.microsoft.com/en-us/legal/terms-of-use" },
  {
    id: "nvidia-terms",
    url: "https://www.nvidia.com/en-us/about-nvidia/terms-of-service/",
  },
  {
    id: "intel-terms",
    url: "https://www.intel.com/content/www/us/en/legal/terms-of-use.html",
  },
  { id: "amd-terms", url: "https://www.amd.com/en/legal/copyright.html" },
  { id: "tsmc-terms", url: "https://www.tsmc.com/english/terms-of-use" },
  { id: "asml-terms", url: "https://www.asml.com/en/legal/terms-of-use" },
  { id: "ftc-copyright", url: "https://www.ftc.gov/site-information/privacy-policy" },
  { id: "eu-reuse", url: "https://commission.europa.eu/legal-notice_en" },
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
