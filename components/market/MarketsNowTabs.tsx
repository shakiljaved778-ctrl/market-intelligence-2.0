"use client";

import { useState } from "react";
import { ChangePill } from "@/components/market/ChangePill";
import { Sparkline } from "@/components/market/Sparkline";
import type { NowRow, NowTabData } from "@/lib/market/markets-now";

const LATENCY: Record<string, string> = {
  live: "Live",
  delayed: "Delayed",
  daily: "Daily",
  peg: "Peg",
};

function sessionDot(state: string): string {
  if (state === "open") return "bg-up";
  if (state === "pre" || state === "post") return "bg-signal";
  return "bg-ink-4";
}

function Row({ r }: { r: NowRow }) {
  return (
    <li className="border-hairline flex items-center justify-between gap-3 border-b py-2.5 last:border-0">
      <span className="min-w-0">
        <span className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-ink text-[13px] font-medium">{r.label}</span>
          {r.via ? <span className="text-ink-3 text-[11px]">{r.via}</span> : null}
          {r.stateLabel ? (
            <span className="t-micro text-ink-4">{r.stateLabel}</span>
          ) : r.latency ? (
            <span className="t-micro text-ink-4">{LATENCY[r.latency]}</span>
          ) : null}
        </span>
        {r.stamp ? (
          <span
            className="text-ink-3 mt-0.5 block text-[11px]"
            title={r.stampTitle ?? undefined}
          >
            {r.stamp}
          </span>
        ) : null}
        {!r.stamp && r.stampTitle ? (
          <span className="sr-only">{r.stampTitle}</span>
        ) : null}
        {r.gap ? (
          <span className="text-ink-4 mt-0.5 block text-[11px]">{r.gap}</span>
        ) : null}
      </span>
      <span className="flex shrink-0 items-center gap-3">
        {r.trend.length > 1 && r.changePct !== null ? (
          <span className="hidden sm:inline-flex" title="Recent daily closes">
            <Sparkline values={r.trend} up={r.changePct >= 0} width={56} height={18} />
          </span>
        ) : null}
        {r.value ? (
          <span className="text-right">
            <span className="tnum text-ink block text-[13px]">{r.value}</span>
            {r.change ? (
              <span className="tnum text-ink-3 block text-[11px]">{r.change}</span>
            ) : null}
          </span>
        ) : (
          <span className="tnum text-ink-3 text-[13px]" title={r.gap ?? undefined}>
            —
          </span>
        )}
        {r.value ? (
          <ChangePill pct={r.changePct} className="w-[72px] justify-end text-[12px]" />
        ) : (
          <span aria-hidden className="w-[72px]" />
        )}
      </span>
    </li>
  );
}

/**
 * Markets Now tabs. Every panel is in the HTML (inactive ones `hidden`), so the
 * figures exist without JavaScript; the buttons only switch the visible one.
 */
export function MarketsNowTabs({ tabs }: { tabs: NowTabData[] }) {
  const [active, setActive] = useState(tabs[0]?.id ?? "us");
  return (
    <div className="border-hairline bg-surface rounded-[8px] border">
      <div
        role="tablist"
        aria-label="Markets"
        className="border-hairline flex gap-1 overflow-x-auto border-b p-1"
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`now-tab-${t.id}`}
            aria-selected={active === t.id}
            aria-controls={`now-panel-${t.id}`}
            onClick={() => setActive(t.id)}
            className={`min-h-[44px] shrink-0 rounded-[5px] px-3 py-1.5 text-[13px] whitespace-nowrap transition-colors ${
              active === t.id ? "bg-brand-soft text-brand" : "text-ink-3 hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div
          key={t.id}
          role="tabpanel"
          id={`now-panel-${t.id}`}
          aria-labelledby={`now-tab-${t.id}`}
          hidden={active !== t.id}
        >
          {t.sessions.length > 0 ? (
            <ul className="border-hairline flex flex-wrap gap-x-4 gap-y-1 border-b px-4 py-2">
              {t.sessions.map((s) => (
                <li
                  key={s.code}
                  className="text-ink-3 inline-flex items-center gap-1.5 text-[11px]"
                >
                  <span
                    aria-hidden
                    className={`inline-block h-1.5 w-1.5 rounded-full ${sessionDot(s.state)}`}
                  />
                  <span className="text-ink-2">{s.label}</span>
                  <span>{s.stateLabel}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {t.sessionLine ? (
            <p className="text-ink-3 border-hairline border-b px-4 py-1.5 text-[11px]">
              {t.sessionLine}
            </p>
          ) : null}
          {t.rows.length > 0 ? (
            <ul className="px-4">
              {t.rows.map((r) => (
                <Row key={r.key} r={r} />
              ))}
            </ul>
          ) : (
            // Mizaan 2.0: every row on the tab was hidden for want of a
            // current value (readerRow); say so instead of a blank panel.
            <p className="text-ink-3 px-4 py-3 text-[13px]">
              No current prices on this tab.
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
