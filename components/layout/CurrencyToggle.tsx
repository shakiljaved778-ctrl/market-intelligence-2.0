"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { CURRENCY_COOKIE, QAR_PER_USD, type DisplayCurrency } from "@/lib/currency/peg";
import { flag } from "@/lib/flags";

const OPTIONS: DisplayCurrency[] = ["USD", "QAR"];

/**
 * Currency toggle (§7, §12). Persists in a cookie so Server Components read it
 * and render the correct figures without a client-side flash. Keyboard-operable
 * from any page — part of the quality floor.
 */
export function CurrencyToggle({ current }: { current: DisplayCurrency }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  function select(next: DisplayCurrency) {
    if (next === current) return;
    // 1 year, site-wide.
    document.cookie = `${CURRENCY_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    // Mizaan 2.0 (#17): a soft refresh can be answered from the router cache,
    // which left USD figures on screen until a reload. Reload the page.
    if (flag("m2Ws1")) window.location.reload();
    else startTransition(() => router.refresh());
  }

  return (
    <div
      role="group"
      aria-label="Display currency"
      className="border-line bg-surface inline-flex items-center rounded-[6px] border p-0.5"
    >
      {OPTIONS.map((ccy) => {
        const active = ccy === current;
        return (
          <button
            key={ccy}
            type="button"
            onClick={() => select(ccy)}
            aria-pressed={active}
            disabled={isPending}
            className={`tnum rounded-[4px] px-2.5 py-1 text-[13px] transition-colors ${
              active ? "bg-raised text-text-hi" : "text-text-mid hover:text-text-hi"
            }`}
          >
            {ccy}
          </button>
        );
      })}
      {/* Mizaan 2.0 (§6.8): QAR figures are converted at the official peg.
          Wide screens only; a phone sees it at the start of the market strip. */}
      {current === "QAR" && flag("m2Ws3") ? (
        <span className="text-ink-3 hidden px-1.5 text-[11px] whitespace-nowrap lg:inline">
          QAR at {QAR_PER_USD} peg
        </span>
      ) : null}
    </div>
  );
}
