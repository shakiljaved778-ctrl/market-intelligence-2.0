import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { isAdminKey } from "@/lib/admin";
import { listAnalyses, listReviewQueue } from "@/lib/news/analyses";
import { decideAnalysis } from "./actions";

/**
 * Analysis review queue (global repositioning §6.2) — admin only, opened with
 * ?key=<ADMIN_TOKEN>. Drafts that failed verification are held here with their
 * findings and are never shown on the site unless an editor publishes one after
 * checking it. Live pieces can be unpublished here.
 */
export const metadata: Metadata = {
  title: "Analysis review queue",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function ReviewQueue({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const key = typeof sp.key === "string" ? sp.key : undefined;
  if (!isAdminKey(key)) notFound();
  const [held, live] = await Promise.all([listReviewQueue(30), listAnalyses(15)]);
  const Decide = ({
    slug,
    status,
    label,
  }: {
    slug: string;
    status: string;
    label: string;
  }) => (
    <form action={decideAnalysis} className="inline">
      <input type="hidden" name="key" value={key} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="status" value={status} />
      <button
        type="submit"
        className="border-hairline text-ink hover:bg-surface-2 rounded-[6px] border px-3 py-1.5 text-[12px]"
      >
        {label}
      </button>
    </form>
  );
  return (
    <div className="mx-auto max-w-[1080px] py-8">
      <PageHeader
        kicker="Admin"
        title="Analysis review queue"
        subtitle="Drafts that did not pass verification are held here, never published automatically. An editor can publish one after checking it, discard it, or unpublish a live piece."
      />
      {held.length === 0 ? (
        <p className="text-ink-3 mt-8 text-[13px]">Nothing is held for review.</p>
      ) : (
        <ul className="mt-8 space-y-6">
          {held.map((a) => (
            <li key={a.slug} className="border-hairline rounded-[10px] border p-5">
              <p className="t-micro text-ink-3">
                {a.createdAt.slice(0, 16).replace("T", " ")} UTC · {a.lens} lens ·{" "}
                {a.model} · story /news/{a.clusterSlug}
              </p>
              <h2 className="text-ink mt-1 text-[17px] font-bold">{a.title}</h2>
              <h3 className="t-micro text-ink-3 mt-3">Findings</h3>
              <ul className="text-ink-2 list-disc pl-5 text-[13px]">
                {a.issues.map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
              <div className="mt-3 flex gap-2">
                <Decide slug={a.slug} status="published" label="Publish anyway" />
                <Decide slug={a.slug} status="rejected" label="Discard" />
              </div>
              <details className="mt-3">
                <summary className="text-ink-3 cursor-pointer text-[12px]">
                  Draft text
                </summary>
                <pre className="text-ink-2 mt-2 text-[12px] whitespace-pre-wrap">
                  {[a.takeaways.map((t) => `- ${t}`).join("\n"), a.bodyMd].join("\n\n")}
                </pre>
              </details>
            </li>
          ))}
        </ul>
      )}

      <h2 className="t-h3 font-editorial text-ink mt-12 mb-3">Published</h2>
      {live.length === 0 ? (
        <p className="text-ink-3 text-[13px]">Nothing is published yet.</p>
      ) : (
        <ul className="divide-hairline border-hairline divide-y border-y">
          {live.map((a) => (
            <li key={a.slug} className="flex items-center justify-between gap-4 py-3">
              <a
                href={`/analysis/${a.slug}`}
                className="text-ink hover:text-brand text-[14px]"
              >
                {a.title}
              </a>
              <Decide slug={a.slug} status="review" label="Unpublish" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
