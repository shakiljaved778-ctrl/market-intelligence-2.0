import { notFound } from "next/navigation";
import { PLANS } from "@/content/plans";
import { PageHeader } from "@/components/layout/PageHeader";
import { flag } from "@/lib/flags";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta(
  "/pricing",
  "Plans",
  "Mizaan plans: Free, Pro, Pro+ and Institutional — what each includes.",
);

const money = (v: number) =>
  v.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  });

/**
 * Plans (master prompt §10.3), behind NEXT_PUBLIC_FLAG_M2_WS7. Prices the
 * owner has not set read "Price to be announced"; nothing can be bought yet.
 */
export default function PricingPage() {
  if (!flag("m2Ws7")) notFound();
  return (
    <div className="py-8">
      <PageHeader
        kicker="plans"
        title="Plans"
        subtitle="Every plan keeps the same rule: each figure shows its source and time, and nothing is personal investment advice."
      />
      <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {PLANS.map((p) => (
          <section
            key={p.id}
            aria-labelledby={`plan-${p.id}`}
            className="card flex flex-col p-5"
          >
            <h2 id={`plan-${p.id}`} className="text-ink text-[18px] font-semibold">
              {p.name}
            </h2>
            <p className="tnum text-ink mt-2 text-[22px] font-semibold">
              {p.priceUsdMonthly === null
                ? "Price to be announced"
                : p.priceUsdMonthly === 0
                  ? "Free"
                  : `${money(p.priceUsdMonthly)} / month`}
            </p>
            <p className="text-ink-2 mt-2 text-[13px]">{p.summary}</p>
            <ul className="text-ink-2 mt-4 space-y-1.5 text-[13px]">
              {p.points.map((x) => (
                <li key={x} className="flex gap-2">
                  <span aria-hidden className="text-signal-strong">
                    ◆
                  </span>
                  {x}
                </li>
              ))}
            </ul>
            <p className="text-ink-3 mt-auto pt-5 text-[12px]">
              {p.id === "free" ? "Available now." : "Subscriptions open soon."}
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}
