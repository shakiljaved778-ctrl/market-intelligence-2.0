import Link from "next/link";
import { notFound } from "next/navigation";
import { DataShell } from "@/components/data/DataShell";
import { DataBlock } from "@/components/data/LevelList";
import { NoData } from "@/components/market/Provenance";
import { instrumentBySymbol } from "@/content/instruments";
import { flag } from "@/lib/flags";
import { epsVerdict, readCalendars } from "@/lib/market/calendar";
import { formatAsOf } from "@/lib/market/provenance";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta(
  "/data/earnings",
  "Earnings — upcoming reports and recent results",
  "Upcoming earnings dates for the companies Mizaan covers, and last week's reported earnings per share against the consensus estimate, from Finnhub.",
);

const eps = (v: number | null | undefined) => (v == null ? "—" : v.toFixed(2));
const VERDICT: Record<string, string> = {
  beat: "Beat",
  miss: "Missed",
  "in line": "In line",
};

export default async function EarningsPage() {
  if (!flag("dataV3")) notFound();
  const cal = await readCalendars(Date.now()).catch(() => null);
  const upcoming = cal?.earnings ?? [];
  const results = cal?.results ?? [];
  const name = (s: string) => instrumentBySymbol(s)?.name ?? "";
  const th = "px-4 py-2 font-medium";
  const td = "px-4 py-2.5";
  return (
    <DataShell
      kicker="data · earnings"
      title="Earnings"
      subtitle="For the companies Mizaan covers. Estimates are Finnhub's consensus; 'beat' or 'missed' compares reported earnings per share with that estimate and says nothing about the share price. Not investment advice."
      current="/data/earnings"
    >
      <DataBlock
        id="earn-results"
        title="Reported in the last week"
        note={cal ? `Finnhub · checked ${formatAsOf(cal.fetchedAt) ?? ""}` : undefined}
      >
        {results.length === 0 ? (
          <NoData>
            {cal?.results
              ? "No covered company reported in the last week."
              : flag("m2Ws1")
                ? "Results coming soon."
                : "Results appear here once the data job has stored them."}
          </NoData>
        ) : (
          <div className="border-hairline overflow-x-auto rounded-[8px] border">
            <table className="w-full min-w-[560px] text-[13px]">
              <thead>
                <tr className="border-hairline text-ink-3 border-b text-left text-[12px]">
                  <th className={th}>Date</th>
                  <th className={th}>Company</th>
                  <th className={`${th} text-right`}>EPS reported</th>
                  <th className={`${th} text-right`}>Consensus</th>
                  <th className={th}>Versus estimate</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r) => {
                  const v = epsVerdict(r);
                  return (
                    <tr
                      key={`${r.symbol}-${r.date}`}
                      className="border-hairline border-b last:border-0"
                    >
                      <td className={`${td} tnum text-ink-3 whitespace-nowrap`}>
                        {r.date}
                      </td>
                      <td className={td}>
                        <Link
                          href={`/quote/${r.symbol}`}
                          className="text-ink hover:text-brand font-medium"
                        >
                          {r.symbol}
                        </Link>{" "}
                        <span className="text-ink-3">{name(r.symbol)}</span>
                      </td>
                      <td className={`${td} tnum text-right`}>{eps(r.epsActual)}</td>
                      <td className={`${td} tnum text-ink-3 text-right`}>
                        {eps(r.epsEstimate)}
                      </td>
                      <td className={`${td} text-ink-2`}>
                        {v ? VERDICT[v] : "No estimate"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </DataBlock>
      <DataBlock id="earn-upcoming" title="Coming up" note="next 14 days">
        {upcoming.length === 0 ? (
          <NoData>
            {cal
              ? "No covered company reports in the next 14 days."
              : flag("m2Ws1")
                ? "Upcoming reports coming soon."
                : "Upcoming reports appear here once the data job has stored them."}
          </NoData>
        ) : (
          <div className="border-hairline overflow-x-auto rounded-[8px] border">
            <table className="w-full min-w-[480px] text-[13px]">
              <thead>
                <tr className="border-hairline text-ink-3 border-b text-left text-[12px]">
                  <th className={th}>Date</th>
                  <th className={th}>Company</th>
                  <th className={th}>Quarter</th>
                  <th className={`${th} text-right`}>Consensus EPS</th>
                </tr>
              </thead>
              <tbody>
                {upcoming.map((r) => (
                  <tr
                    key={`${r.symbol}-${r.date}`}
                    className="border-hairline border-b last:border-0"
                  >
                    <td className={`${td} tnum text-ink-3 whitespace-nowrap`}>
                      {r.date}
                    </td>
                    <td className={td}>
                      <Link
                        href={`/quote/${r.symbol}`}
                        className="text-ink hover:text-brand font-medium"
                      >
                        {r.symbol}
                      </Link>{" "}
                      <span className="text-ink-3">{name(r.symbol)}</span>
                    </td>
                    <td className={`${td} text-ink-3`}>
                      {r.quarter && r.year ? `Q${r.quarter} ${r.year}` : "—"}
                    </td>
                    <td className={`${td} tnum text-right`}>{eps(r.epsEstimate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DataBlock>
    </DataShell>
  );
}
