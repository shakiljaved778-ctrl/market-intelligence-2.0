"use client";

import { useState } from "react";
import { track } from "@/lib/analytics/events";

/**
 * Mizaan 2.0 §10.4: start a checkout. Signed out → the account page first.
 * The plan changes only when the payment provider confirms it.
 */
export function SubscribeButton({ plan, name }: { plan: string; name: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function go() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      if (res.status === 401) {
        window.location.href = "/account";
        return;
      }
      const data = (await res.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
      };
      if (!res.ok || !data.url) {
        setError(data.error ?? "Something went wrong.");
        setBusy(false);
        return;
      }
      track("checkout_start", { plan });
      window.location.href = data.url;
    } catch {
      setError("No connection. Try again.");
      setBusy(false);
    }
  }

  return (
    <div className="mt-auto pt-5">
      <button
        type="button"
        onClick={() => void go()}
        disabled={busy}
        className="bg-brand text-on-brand w-full rounded-[6px] px-3 py-2 text-[13px] font-medium"
      >
        Subscribe to {name}
      </button>
      {error ? (
        <p role="alert" className="text-ink-2 mt-2 text-[12px]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
