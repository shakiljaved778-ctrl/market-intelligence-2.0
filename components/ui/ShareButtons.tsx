"use client";

import { useState } from "react";
import { flag } from "@/lib/flags";

/** Share + copy-link buttons. Uses the Web Share API when available, else copy. */
export function ShareButtons({ title, url }: { title: string; url?: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  }

  async function share() {
    try {
      if (typeof navigator !== "undefined" && "share" in navigator) {
        await navigator.share({ title, url: window.location.href });
      } else {
        await copy();
      }
    } catch {
      /* user cancelled or unsupported */
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={share} className="btn btn-ghost text-[12px]">
        <span aria-hidden>↗</span> Share
      </button>
      <button type="button" onClick={copy} className="btn btn-ghost text-[12px]">
        {copied ? "Copied ✓" : "Copy link"}
      </button>
      {flag("uxV3") && url ? (
        <>
          {/* v3 Phase 6: plain share links — no third-party script loads. */}
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost text-[12px]"
          >
            WhatsApp
          </a>
          <a
            href={`https://x.com/intent/post?text=${encodeURIComponent(title)}&url=${encodeURIComponent(url)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost text-[12px]"
          >
            X
          </a>
          <a
            href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost text-[12px]"
          >
            LinkedIn
          </a>
        </>
      ) : null}
    </div>
  );
}
