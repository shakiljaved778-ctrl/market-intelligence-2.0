/**
 * READ-ONLY QA for short headlines (owner decision, 2026-12-01): takes this
 * week's long source headlines from the database, asks Groq for short forms
 * through the real prompt and checks (lib/providers/groq-headline.ts), and
 * prints source → result. Writes nothing. Run by .github/workflows/qa-headlines.yml.
 */
import { sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { cleanText } from "@/lib/curation/normalize";
import { trimHeadline, withinHeadlineLimit } from "@/lib/news/headline";
import { HEADLINES_PER_CALL, shortenHeadlines } from "@/lib/providers/groq-headline";

async function main(): Promise<void> {
  const db = getDb();
  if (!db) throw new Error("no database configured");
  const res = await db.execute(sql`
    select c.title, a.dek
    from clusters c
    left join cluster_articles ca on ca.cluster_id = c.id and ca.is_primary
    left join articles a on a.id = ca.article_id
    where c.status = 'published' and c.event_time > now() - interval '7 days'
      and length(c.title) > 55
    order by c.importance_score desc
    limit 120`);
  type Row = { title: string; dek: string | null };
  const raw = res as unknown as Row[] | { rows: Row[] };
  const rows = Array.isArray(raw) ? raw : raw.rows;
  const long = rows.filter((r) => !withinHeadlineLimit(r.title));
  console.log(
    `published stories this week with long titles: ${long.length} (of ${rows.length} over 55 chars)`,
  );
  // One batch per minute at most: Groq's free tier limits tokens per minute.
  const batches = [
    long.slice(0, HEADLINES_PER_CALL),
    long.slice(HEADLINES_PER_CALL, HEADLINES_PER_CALL * 2),
  ];
  let ok = 0;
  let total = 0;
  for (const [n, batch] of batches.entries()) {
    if (batch.length === 0) continue;
    if (n > 0) await new Promise((r) => setTimeout(r, 65_000));
    const out = await shortenHeadlines(batch);
    if (!out) {
      console.log("Groq unavailable");
      break;
    }
    console.log(`\nmodel: ${out.model}`);
    batch.forEach((b, i) => {
      total += 1;
      const h = out.headlines[i];
      if (h) ok += 1;
      console.log(`\nSOURCE (${b.title.split(/\s+/).length} w): ${b.title}`);
      console.log(
        h
          ? `  AI   (${h.split(/\s+/).length} w): ${h}`
          : `  TRIM (AI failed checks): ${trimHeadline(cleanText(b.title))}\n       AI said: ${out.answers[i]?.text ?? "-"}\n       issues: ${out.answers[i]?.issues.join("; ")}`,
      );
    });
  }
  console.log(`\naccepted ${ok} of ${total}`);
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
