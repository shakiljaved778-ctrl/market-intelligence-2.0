import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { timingSafeEqual } from "node:crypto";
import { PageHeader } from "@/components/layout/PageHeader";
import { BUCKETS, BUCKET_LABELS, MIX_CONFIG } from "@/lib/news/mix";
import {
  mixReport,
  share,
  DASHBOARD_SLOTS,
  type MixWindowReport,
} from "@/lib/news/mix-report";
import { readWire } from "@/lib/news/read";

/**
 * Content-mix dashboard (global repositioning §5.2) — admin only. Opened with
 * /admin/mix?key=<MIX_DASHBOARD_TOKEN>; without the variable set, or with a
 * wrong key, the page does not exist (404). Not linked, not indexed.
 */
export const metadata: Metadata = {
  title: "Content mix",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

function authorised(key: string | undefined): boolean {
  const token = process.env.MIX_DASHBOARD_TOKEN;
  if (!token || !key) return false;
  const a = Buffer.from(key);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}

const pct = (v: number) => `${v.toFixed(0)}%`;

function Window({ r }: { r: MixWindowReport }) {
  return (
    <section className="mt-10" aria-label={r.label}>
      <h2 className="t-h3 font-editorial text-ink mb-3">{r.label}</h2>
      <div className="border-hairline overflow-x-auto rounded-[10px] border">
        <table className="w-full min-w-[560px] text-[14px]">
          <thead>
            <tr className="border-hairline text-ink-3 border-b text-left text-[12px]">
              <th className="px-4 py-2 font-medium">Bucket</th>
              <th className="px-4 py-2 text-right font-medium">Target</th>
              <th className="px-4 py-2 text-right font-medium">Shown (slots)</th>
              <th className="px-4 py-2 text-right font-medium">Shown share</th>
              <th className="px-4 py-2 text-right font-medium">Published (supply)</th>
            </tr>
          </thead>
          <tbody>
            {BUCKETS.map((b) => (
              <tr key={b} className="border-hairline border-b last:border-0">
                <td className="text-ink px-4 py-2.5">{BUCKET_LABELS[b]}</td>
                <td className="tnum text-ink-2 px-4 py-2.5 text-right">
                  {MIX_CONFIG.shares[b]}%
                </td>
                <td className="tnum text-ink-2 px-4 py-2.5 text-right">
                  {r.actual[b]} / {r.target[b]}
                </td>
                <td className="tnum text-ink px-4 py-2.5 text-right">
                  {pct(share(r.actual, b))}
                </td>
                <td className="tnum text-ink-2 px-4 py-2.5 text-right">
                  {r.supply[b]} ({pct(share(r.supply, b))})
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3 className="t-micro text-ink-3 mt-5 mb-2">Deviations</h3>
      {r.deviations.length === 0 ? (
        <p className="text-ink-3 text-[13px]">None: every bucket filled its slots.</p>
      ) : (
        <ul className="text-ink-2 space-y-1 text-[13px]">
          {r.deviations.map((d, i) => (
            <li key={`${d.day}-${d.bucket}-${i}`} className="tnum">
              {d.day} · {BUCKET_LABELS[d.bucket]} filled {d.filled} of {d.wanted}
              {Object.keys(d.backfilledBy).length > 0
                ? ` · backfilled by ${Object.entries(d.backfilledBy)
                    .map(
                      ([b, n]) =>
                        `${BUCKET_LABELS[b as keyof typeof BUCKET_LABELS]} ×${n}`,
                    )
                    .join(", ")}`
                : ""}
              {d.unfilled > 0 ? ` · ${d.unfilled} left empty` : ""}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function MixDashboard({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const key = typeof sp.key === "string" ? sp.key : undefined;
  if (!authorised(key)) notFound();
  const wire = await readWire();
  const now = Date.now();
  return (
    <div className="pb-12">
      <div className="mx-auto max-w-[1080px] py-8">
        <PageHeader
          kicker="Admin"
          title="Content mix"
          subtitle={`Target ${BUCKETS.map((b) => `${BUCKET_LABELS[b]} ${MIX_CONFIG.shares[b]}%`).join(" · ")} (config/content-mix.json). "Shown" is what the mix layer selects for the homepage's ${DASHBOARD_SLOTS} top and Latest slots from each 24-hour window; "Published" is every eligible story in the window.`}
        />
        <Window r={mixReport(wire, now, 1)} />
        <Window r={mixReport(wire, now, 7)} />
      </div>
    </div>
  );
}
