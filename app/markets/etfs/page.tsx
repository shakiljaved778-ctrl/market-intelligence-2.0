import Link from "next/link";
import { notFound } from "next/navigation";
import { DataShell } from "@/components/data/DataShell";
import { FundsFootnote, FundsTable } from "@/components/market/FundsDesk";
import { flag } from "@/lib/flags";
import { readFundsDesk } from "@/lib/market/funds-read";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta(
  "/markets/etfs",
  "Funds and ETFs",
  "Exchange-traded funds by group — core, size, sectors, AI and chips, bonds, commodities, Gulf and private markets — with price returns from stored daily closes.",
);

/** Front page enhancement 7.1 (m3Funds): the full ETF desk. */
export default async function EtfsPage() {
  if (!flag("m3Funds")) notFound();
  const desk = await readFundsDesk();
  return (
    <DataShell
      kicker="markets · funds"
      title="Funds and ETFs"
      subtitle="US-listed exchange-traded funds by group, with price returns from stored daily closes. Information only, not investment advice."
      current="/markets/etfs"
    >
      {desk.tabs.length === 0 ? (
        <p className="text-ink-3 text-[14px]">No fund prices are stored yet.</p>
      ) : (
        desk.tabs.map((t) => (
          <section key={t.id} aria-labelledby={`etf-${t.id}`} className="mb-10">
            <h2 id={`etf-${t.id}`} className="t-h3 font-editorial text-ink mb-3">
              {t.label}
            </h2>
            <FundsTable rows={t.rows} />
          </section>
        ))
      )}
      <FundsFootnote tabs={desk.tabs} demo={desk.demo} />
      <section
        aria-labelledby="etf-other"
        className="border-hairline mt-10 border-t pt-6"
      >
        <h2 id="etf-other" className="t-h3 font-editorial text-ink mb-2">
          Mutual funds and venture capital
        </h2>
        <div className="text-ink-2 max-w-[68ch] space-y-3 text-[14px] leading-relaxed">
          <p>
            A mutual fund is priced once a day, after the market closes, at its net
            asset value: what its holdings are worth, divided by its shares. Mizaan has
            no approved free source for those daily values, so it does not list them
            here.
          </p>
          <p>
            Venture capital and private equity funds have no daily price at all: their
            holdings are valued a few times a year. You can follow them through the news
            and through the listed firms that manage them (the Private markets group
            above shows shares of Blackstone, KKR, Apollo and Carlyle, and a fund of
            listed private-equity firms).
          </p>
          <p>
            <Link href="/news/section/venture" className="text-brand">
              Venture capital news
            </Link>{" "}
            ·{" "}
            <Link href="/news/section/privateequity" className="text-brand">
              Private equity news
            </Link>
          </p>
        </div>
      </section>
    </DataShell>
  );
}
