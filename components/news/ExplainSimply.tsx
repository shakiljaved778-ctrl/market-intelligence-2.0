"use client";

import { useState } from "react";
import type { GlossaryEntry } from "@/content/glossary";

/**
 * "Explain simply" (global repositioning §6.4): a toggle that shows a
 * plain-English guide to the finance terms used in the piece. Definitions are
 * Mizaan's curated glossary (content/glossary.ts), not AI output.
 */
export function ExplainSimply({ terms }: { terms: GlossaryEntry[] }) {
  const [open, setOpen] = useState(false);
  if (terms.length === 0) return null;
  return (
    <div className="border-hairline bg-surface mb-6 rounded-[8px] border">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="explain-simply"
        onClick={() => setOpen((v) => !v)}
        className="text-ink hover:text-brand flex min-h-[44px] w-full items-center justify-between px-4 py-2 text-left text-[13px] font-medium"
      >
        Explain simply: {terms.length} {terms.length === 1 ? "term" : "terms"} in plain
        English
        <span aria-hidden>{open ? "−" : "+"}</span>
      </button>
      <dl
        id="explain-simply"
        hidden={!open}
        className="border-hairline border-t px-4 py-3"
      >
        {terms.map((t) => (
          <div key={t.term} className="py-1.5">
            <dt className="text-ink text-[13px] font-medium">{t.term}</dt>
            <dd className="text-ink-2 text-[13px] leading-relaxed">{t.plain}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
