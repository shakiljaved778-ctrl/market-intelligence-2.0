import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { isAdminKey } from "@/lib/admin";
import { listReviewQueue } from "@/lib/news/analyses";

/**
 * Analysis review queue (global repositioning §6.2) — admin only, opened with
 * ?key=<ADMIN_TOKEN>. Drafts that failed verification are held here with their
 * findings and are never shown on the site. Read-only: publishing a held piece
 * means fixing the cause, not overriding the checks.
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
  if (!isAdminKey(typeof sp.key === "string" ? sp.key : undefined)) notFound();
  const held = await listReviewQueue(30);
  return (
    <div className="mx-auto max-w-[1080px] py-8">
      <PageHeader
        kicker="Admin"
        title="Analysis review queue"
        subtitle="Drafts that did not pass verification. They are stored, never published."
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
    </div>
  );
}
