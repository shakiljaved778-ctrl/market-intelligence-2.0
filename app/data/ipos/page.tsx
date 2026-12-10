import { notFound } from "next/navigation";
import { DataShell } from "@/components/data/DataShell";
import { DataBlock, GapList } from "@/components/data/LevelList";
import { NoData } from "@/components/market/Provenance";
import { flag } from "@/lib/flags";
import { readCalendars } from "@/lib/market/calendar";
import { formatAsOf } from "@/lib/market/provenance";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta(
  "/data/ipos",
  "IPOs — US listings, past week and month ahead",
  "US initial public offerings from the past week and the coming month, with exchange, price range and status as Finnhub reports them.",
);

export default async function IposPage() {
  if (!flag("dataV3")) notFound();
  const cal = await readCalendars(Date.now()).catch(() => null);
  const ipos = cal?.ipos ?? [];
  const th = "px-4 py-2 font-medium";
  const td = "px-4 py-2.5";
  return (
    <DataShell
      kicker="data · ipos"
      title="IPOs"
      subtitle="US listings as Finnhub reports them: the price is the range or price stated in the filing, not a trading price. Not investment advice."
      current="/data/ipos"
    >
      <DataBlock
        id="ipo-us"
        title="US listings"
        note={cal ? `Finnhub · checked ${formatAsOf(cal.fetchedAt) ?? ""}` : undefined}
      >
        {ipos.length === 0 ? (
          <NoData>
            {cal
              ? "No US IPOs in the past week or the month ahead."
              : flag("m2Ws1")
                ? "IPO dates coming soon."
                : "IPOs appear here once the data job has stored them."}
          </NoData>
        ) : (
          <div className="border-hairline overflow-x-auto rounded-[8px] border">
            <table className="w-full min-w-[560px] text-[13px]">
              <thead>
                <tr className="border-hairline text-ink-3 border-b text-left text-[12px]">
                  <th className={th}>Date</th>
                  <th className={th}>Company</th>
                  <th className={th}>Exchange</th>
                  <th className={th}>Price (as filed)</th>
                  <th className={th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {ipos.map((i) => (
                  <tr
                    key={`${i.symbol ?? i.name}-${i.date}`}
                    className="border-hairline border-b last:border-0"
                  >
                    <td className={`${td} tnum text-ink-3 whitespace-nowrap`}>
                      {i.date}
                    </td>
                    <td className={`${td} text-ink`}>
                      {i.name ?? i.symbol}
                      {i.symbol && i.name ? (
                        <span className="text-ink-3"> ({i.symbol})</span>
                      ) : null}
                    </td>
                    <td className={`${td} text-ink-3`}>{i.exchange ?? "—"}</td>
                    <td className={`${td} tnum`}>{i.price ?? "—"}</td>
                    <td className={`${td} text-ink-3`}>{i.status ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <GapList
          gaps={[
            {
              name: "GCC IPO tracker (pipeline, pricing, subscription, first-day move)",
              reason:
                "Needs Gulf exchange disclosure feeds or prospectus filings Mizaan does not take yet",
            },
          ]}
        />
      </DataBlock>
    </DataShell>
  );
}
