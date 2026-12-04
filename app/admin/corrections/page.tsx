import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { isAdminKey } from "@/lib/admin";
import { dbListCorrections } from "@/lib/db/queries/corrections";
import { flag } from "@/lib/flags";
import { formatAstDate } from "@/lib/format/datetime";
import { issueCorrection } from "./actions";

export const metadata: Metadata = {
  title: "Issue a correction",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * v3 Phase 7B (`distV3`, brief §12.3): the corrections queue, admin only,
 * opened with ?key=<ADMIN_TOKEN> like the analysis review queue. A correction
 * issued here is published on /corrections and, with a story slug, on that
 * story's page. Corrections are permanent: there is no edit or delete.
 */
export default async function CorrectionsAdmin({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const key = typeof sp.key === "string" ? sp.key : undefined;
  if (!flag("distV3") || !isAdminKey(key)) notFound();
  const recent = await dbListCorrections(20);
  const field =
    "border-hairline bg-surface text-ink w-full rounded-[6px] border px-3 py-2 text-[14px]";
  return (
    <div className="mx-auto max-w-[760px] py-8">
      <PageHeader
        kicker="Admin"
        title="Issue a correction"
        subtitle="A correction is published at once on /corrections and on the story page. It is permanent: it cannot be edited or removed; a later correction can correct it."
      />
      {sp.issued === "1" ? (
        <p
          role="status"
          className="bg-up-soft text-ink mt-6 rounded-[6px] px-3 py-2 text-[13px]"
        >
          Correction published.
        </p>
      ) : null}
      {sp.error ? (
        <p
          role="alert"
          className="bg-down-soft text-ink mt-6 rounded-[6px] px-3 py-2 text-[13px]"
        >
          {sp.error === "missing"
            ? "A note and a headline (or a story slug to take it from) are required."
            : "The correction could not be saved. Try again."}
        </p>
      ) : null}
      <form action={issueCorrection} className="mt-6 flex flex-col gap-4">
        <input type="hidden" name="key" value={key} />
        <label className="flex flex-col gap-1.5 text-[13px]">
          <span className="text-ink-2">Story slug or URL (optional)</span>
          <input
            name="slug"
            className={field}
            placeholder="/news/fed-holds-rates-1a2b3c"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px]">
          <span className="text-ink-2">
            Headline (leave empty to use the story&rsquo;s)
          </span>
          <input name="headline" maxLength={200} className={field} />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px]">
          <span className="text-ink-2">What was wrong and what changed</span>
          <textarea name="note" required maxLength={1000} rows={4} className={field} />
        </label>
        <button type="submit" className="btn btn-primary self-start">
          Publish correction
        </button>
      </form>
      <h2 className="t-h3 font-editorial text-ink mt-10 mb-3">Recent corrections</h2>
      {recent.length === 0 ? (
        <p className="text-ink-3 text-[13px]">None issued yet.</p>
      ) : (
        <ul className="border-hairline border-t">
          {recent.map((c) => (
            <li key={c.id} className="border-hairline border-b py-3 text-[13px]">
              <span className="text-ink-3">{formatAstDate(c.issuedAt)}</span> ·{" "}
              {c.storySlug ? (
                <Link href={`/news/${c.storySlug}`} className="text-brand">
                  {c.headline}
                </Link>
              ) : (
                c.headline
              )}
              <p className="text-ink-2 mt-1">{c.note}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
