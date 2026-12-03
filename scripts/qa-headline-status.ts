/**
 * READ-ONLY diagnostic (2026-12-02): for this week's long source headlines,
 * print the stored short headline (if any), what it was made for, and the
 * checks' verdict on it now. Calls no model and writes nothing.
 * Run by .github/workflows/qa-headlines.yml with mode=status.
 */
import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { cleanText } from "@/lib/curation/normalize";
import { shortHeadlineIssues, withinHeadlineLimit } from "@/lib/news/headline";
import { clustersNeedingShortTitle } from "@/lib/db/queries/headlines";

type Row = {
  title: string;
  dek: string | null;
  short_title: string | null;
  short_title_for: string | null;
  event_time: string;
};

async function main(): Promise<void> {
  const db = getDb();
  if (!db) throw new Error("no database configured");
  const res = await db.execute(sql`
    select c.title, a.dek, c.short_title, c.short_title_for, c.event_time
    from clusters c
    left join cluster_articles ca on ca.cluster_id = c.id and ca.is_primary
    left join articles a on a.id = ca.article_id
    where c.status = 'published' and c.event_time > now() - interval '3 days'
      and length(c.title) > 55
    order by c.importance_score desc
    limit 200`);
  const raw = res as unknown as Row[] | { rows: Row[] };
  const rows = (Array.isArray(raw) ? raw : raw.rows).filter(
    (r) => !withinHeadlineLimit(cleanText(r.title)),
  );
  let ok = 0;
  let failed = 0;
  let stale = 0;
  let never = 0;
  for (const r of rows) {
    let verdict: string;
    if (r.short_title_for === null) {
      never += 1;
      verdict = "NOT ATTEMPTED";
    } else if (r.short_title_for !== r.title) {
      stale += 1;
      verdict = "MADE FOR AN OLDER TITLE";
    } else if (!r.short_title) {
      failed += 1;
      verdict = "AI FAILED CHECKS (not retried)";
    } else {
      const issues = shortHeadlineIssues(r.short_title, {
        title: cleanText(r.title),
        dek: r.dek ? cleanText(r.dek) : null,
      });
      if (issues.length === 0) ok += 1;
      else failed += 1;
      verdict =
        issues.length === 0 ? "OK" : `STORED BUT FAILS NOW: ${issues.join("; ")}`;
    }
    console.log(
      `\n[${verdict}] ${r.event_time}\n  source: ${r.title}\n  short : ${r.short_title ?? "-"}`,
    );
  }
  console.log(
    `\nlong headlines (3 days): ${rows.length}; ok ${ok}; failed ${failed}; made for older title ${stale}; not attempted ${never}`,
  );
  // The job's own selection query (read-only): what the next run would take.
  const next = await clustersNeedingShortTitle(30);
  const longNext = next.filter((c) => !withinHeadlineLimit(cleanText(c.title)));
  console.log(
    `\nnext run's candidates: ${next.length} selected, ${longNext.length} over the limit`,
  );
  for (const c of next.slice(0, 10)) console.log(`  - ${c.title}`);
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
