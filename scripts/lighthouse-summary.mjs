#!/usr/bin/env node
/**
 * Print a one-line-per-URL summary of a Lighthouse CI run (median run per
 * URL): performance, accessibility, LCP and CLS. Reads the filesystem upload
 * of `lhci autorun` (manifest.json). Used by the e2e-m3 CI job.
 *
 *   node scripts/lighthouse-summary.mjs .lighthouseci-m3
 */
import { readFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2] ?? ".lighthouseci";
const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
const lines = [
  "| URL | Performance | Accessibility | LCP (s) | CLS |",
  "|---|---|---|---|---|",
];
for (const run of manifest.filter((r) => r.isRepresentativeRun)) {
  const lhr = JSON.parse(readFileSync(run.jsonPath, "utf8"));
  const a = lhr.audits;
  lines.push(
    `| ${new URL(run.url).pathname} | ${Math.round(lhr.categories.performance.score * 100)} | ${Math.round(lhr.categories.accessibility.score * 100)} | ${(a["largest-contentful-paint"].numericValue / 1000).toFixed(2)} | ${a["cumulative-layout-shift"].numericValue.toFixed(3)} |`,
  );
}
console.log(lines.join("\n"));
if (process.env.GITHUB_STEP_SUMMARY)
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    `## Lighthouse (mobile, m3 switches on)\n\n${lines.join("\n")}\n`,
  );
