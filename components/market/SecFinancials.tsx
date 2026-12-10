import type { DisplayCurrency } from "@/lib/currency/peg";
import { formatCompactMoney, formatMoney } from "@/lib/format/currency";
import type { SecFacts } from "@/lib/providers/sec-xbrl";

const pct = (v: number | null) => (v === null ? "—" : `${(v * 100).toFixed(1)}%`);
const DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/**
 * Mizaan 2.0 (§8.1): five years of annual figures from the company's own SEC
 * filings (XBRL). Money follows the USD/QAR toggle at the peg; margins and EPS
 * per share are shown as filed (margins are never converted). A figure the
 * company did not file in that form shows "—".
 */
export function SecFinancials({
  facts,
  currency,
}: {
  facts: SecFacts;
  currency: DisplayCurrency;
}) {
  const years = [...facts.years].reverse();
  const rows: { label: string; cell: (y: (typeof years)[number]) => string }[] = [
    { label: "Revenue", cell: (y) => formatCompactMoney(y.revenue, currency) },
    { label: "Gross margin", cell: (y) => pct(y.grossMargin) },
    { label: "Operating margin", cell: (y) => pct(y.operatingMargin) },
    { label: "Net income", cell: (y) => formatCompactMoney(y.netIncome, currency) },
    { label: "Net margin", cell: (y) => pct(y.netMargin) },
    {
      label: "Diluted EPS",
      cell: (y) => (y.epsDiluted === null ? "—" : formatMoney(y.epsDiluted, currency)),
    },
  ];
  return (
    <section aria-labelledby="sec-financials-heading" className="mt-8">
      <h2
        id="sec-financials-heading"
        className="text-text-mid mb-2.5 text-[13px] font-medium"
      >
        Financials · annual, from SEC filings
      </h2>
      <div className="list-card overflow-x-auto">
        <table className="w-full min-w-[480px] text-[13px]">
          <thead>
            <tr className="border-line border-b">
              <th
                scope="col"
                className="text-text-low px-3.5 py-2 text-left font-normal"
              >
                <span className="sr-only">Measure</span>
              </th>
              {years.map((y) => (
                <th
                  key={y.year}
                  scope="col"
                  className="tnum text-text-low px-3.5 py-2 text-right font-normal"
                >
                  {y.year}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label} className="border-line border-b last:border-0">
                <th
                  scope="row"
                  className="text-text-mid px-3.5 py-2 text-left font-normal"
                >
                  {r.label}
                </th>
                {years.map((y) => (
                  <td key={y.year} className="tnum text-text-hi px-3.5 py-2 text-right">
                    {r.cell(y)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-text-low mt-2 text-[11px]">
        Source: SEC EDGAR XBRL filings of {facts.entityName} (CIK {facts.cik}) · fetched{" "}
        {DATE.format(new Date(facts.fetchedAt))}. Each fiscal year is shown under the
        calendar year the SEC aligns it to.
        {currency === "QAR" ? " Money in QAR at the 3.64 peg; margins as filed." : ""}
      </p>
    </section>
  );
}
