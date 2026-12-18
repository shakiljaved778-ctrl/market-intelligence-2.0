"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { NEWSLETTERS, PRICE_THRESHOLDS } from "@/content/account";
import type { Alert, WatchItem } from "@/lib/account/types";
import { track } from "@/lib/analytics/events";
import { loadWatchlist } from "@/lib/my/watchlist";

/**
 * Mizaan 2.0 §10.1–10.2: the account page's forms (sign-in, newsletter
 * preferences, watchlist, alerts). Every write goes through /api/account/*,
 * which applies the plan limits; these forms only show the result.
 */

const input =
  "border-line bg-surface text-text-hi min-w-0 rounded-[6px] border px-3 py-2 text-[13px]";
const button = "bg-brand text-on-brand rounded-[6px] px-3 py-2 text-[13px] font-medium";
const quiet =
  "border-line text-text-mid hover:text-text-hi rounded-[6px] border px-2.5 py-1 text-[12px]";

async function call<T>(
  url: string,
  method: string,
  body?: unknown,
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const res = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) return { ok: false, error: data.error ?? "Something went wrong." };
    return { ok: true, data };
  } catch {
    return { ok: false, error: "No connection. Try again." };
  }
}

export function SignInForm({ google }: { google: boolean }) {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("busy");
    setError(null);
    const r = await call<{ ok: boolean }>("/api/account/login", "POST", { email });
    if (r.ok) setState("sent");
    else {
      setState("idle");
      setError(r.error);
    }
  }

  return (
    <section aria-labelledby="signin-heading" className="card max-w-[520px] p-5">
      <h2 id="signin-heading" className="text-text-hi text-[15px] font-semibold">
        Sign in or create an account
      </h2>
      <p className="text-text-low mt-1 text-[12px]">
        We email you a link that signs you in. There is no password.
      </p>
      {state === "sent" ? (
        <p role="status" className="text-text-hi mt-3 text-[13px]">
          Check your inbox: the link works once, for 15 minutes.
        </p>
      ) : (
        <form onSubmit={submit} className="mt-3 flex gap-2">
          <label htmlFor="signin-email" className="sr-only">
            Email address
          </label>
          <input
            id="signin-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={`${input} flex-1`}
          />
          <button type="submit" disabled={state === "busy"} className={button}>
            Email me a link
          </button>
        </form>
      )}
      {error ? (
        <p role="alert" className="text-text-mid mt-2 text-[13px]">
          {error}
        </p>
      ) : null}
      {google ? (
        <p className="mt-4 text-[13px]">
          <a
            href="/api/account/google"
            className="text-text-hi underline underline-offset-2"
          >
            Sign in with Google
          </a>
        </p>
      ) : null}
    </section>
  );
}

export function NewsletterPrefs({ initial }: { initial: string[] }) {
  const [chosen, setChosen] = useState<string[]>(initial);
  const [note, setNote] = useState<string | null>(null);

  async function toggle(id: string) {
    const next = chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id];
    setChosen(next);
    const r = await call<{ newsletters: string[] }>("/api/account/profile", "PUT", {
      newsletters: next,
    });
    setNote(r.ok ? "Saved." : r.error);
    if (r.ok) setChosen(r.data.newsletters);
  }

  return (
    <section aria-labelledby="prefs-heading" className="card p-5">
      <h2 id="prefs-heading" className="text-text-hi text-[15px] font-semibold">
        Newsletters
      </h2>
      <p className="text-text-low mt-1 text-[12px]">
        Your choices are saved with your account. Lists marked “starts at launch” are
        not sent yet.
      </p>
      <ul className="mt-3 space-y-2 text-[13px]">
        {NEWSLETTERS.map((n) => (
          <li key={n.id}>
            <label className="text-text-hi flex items-center gap-2">
              <input
                type="checkbox"
                checked={chosen.includes(n.id)}
                onChange={() => void toggle(n.id)}
              />
              {n.name}
              {n.live ? null : (
                <span className="text-text-low">· starts at launch</span>
              )}
            </label>
          </li>
        ))}
      </ul>
      <p aria-live="polite" className="text-text-low mt-2 text-[12px]">
        {note}
      </p>
    </section>
  );
}

export function WatchlistEditor({ initial }: { initial: WatchItem[] }) {
  const [items, setItems] = useState<WatchItem[]>(initial);
  const [symbol, setSymbol] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [local, setLocal] = useState<string[]>([]);
  const list = items[0]?.list ?? "Watchlist";
  const symbols = items.filter((i) => i.list === list).map((i) => i.symbol);

  useEffect(() => {
    setLocal(loadWatchlist());
  }, []);

  async function save(next: string[], added?: string) {
    const r = await call<{ items: WatchItem[] }>("/api/account/watchlist", "PUT", {
      list,
      symbols: next,
    });
    if (r.ok) {
      setItems(r.data.items);
      setNote("Saved.");
      if (added) track("watchlist_add", { symbol: added, where: "account" });
    } else setNote(r.error);
  }

  const importable = local.filter((s) => !symbols.includes(s));

  return (
    <section aria-labelledby="watch-heading" className="card p-5">
      <h2 id="watch-heading" className="text-text-hi text-[15px] font-semibold">
        Watchlist
      </h2>
      {symbols.length === 0 ? (
        <p className="text-text-low mt-2 text-[13px]">No symbols saved yet.</p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Saved symbols">
          {symbols.map((s) => (
            <li
              key={s}
              className="border-line flex items-center gap-2 rounded-[6px] border px-2 py-1"
            >
              <Link
                href={`/quote/${encodeURIComponent(s)}`}
                className="tnum text-text-hi text-[13px]"
              >
                {s}
              </Link>
              <button
                type="button"
                aria-label={`Remove ${s}`}
                className="text-text-low hover:text-text-hi text-[12px]"
                onClick={() => void save(symbols.filter((x) => x !== s))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const s = symbol.trim().toUpperCase();
          if (!s) return;
          setSymbol("");
          void save([...symbols, s], s);
        }}
      >
        <label htmlFor="watch-symbol" className="sr-only">
          Symbol to add
        </label>
        <input
          id="watch-symbol"
          value={symbol}
          onChange={(e) => setSymbol(e.target.value)}
          placeholder="Symbol, e.g. AAPL"
          className={`${input} w-[180px]`}
        />
        <button type="submit" className={button}>
          Add
        </button>
      </form>
      {importable.length > 0 ? (
        <p className="mt-3 text-[12px]">
          <button
            type="button"
            className={quiet}
            onClick={() => void save([...symbols, ...importable])}
          >
            Add {importable.length} saved in this browser
          </button>
        </p>
      ) : null}
      <p aria-live="polite" className="text-text-low mt-2 text-[12px]">
        {note}
      </p>
    </section>
  );
}

function describe(a: Alert): string {
  if (a.kind === "price")
    return `${a.target} moves ${a.thresholdPct}% or more in a day`;
  if (a.kind === "filing") return `New SEC filing for ${a.target}`;
  return `New story on ${a.target}`;
}

export function AlertsEditor({ initial }: { initial: Alert[] }) {
  const [alerts, setAlerts] = useState<Alert[]>(initial);
  const [kind, setKind] = useState<"price" | "news" | "filing">("price");
  const [target, setTarget] = useState("");
  const [threshold, setThreshold] = useState<number>(PRICE_THRESHOLDS[1]);
  const [note, setNote] = useState<string | null>(null);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const r = await call<{ alert: Alert }>("/api/account/alerts", "POST", {
      kind,
      target,
      thresholdPct: kind === "price" ? threshold : null,
    });
    if (r.ok) {
      setAlerts([...alerts, r.data.alert]);
      setTarget("");
      setNote("Alert saved.");
      track("alert_create", { kind });
    } else setNote(r.error);
  }

  async function remove(id: number) {
    const r = await call<{ ok: boolean }>(`/api/account/alerts?id=${id}`, "DELETE");
    if (r.ok) setAlerts(alerts.filter((a) => a.id !== id));
    else setNote(r.error);
  }

  return (
    <section aria-labelledby="alerts-heading" className="card p-5">
      <h2 id="alerts-heading" className="text-text-hi text-[15px] font-semibold">
        Email alerts
      </h2>
      <p className="text-text-low mt-1 text-[12px]">
        Checked every hour against stored prices and stories. Information only, not
        investment advice.
      </p>
      {alerts.length === 0 ? (
        <p className="text-text-low mt-2 text-[13px]">No alerts yet.</p>
      ) : (
        <ul className="mt-3 space-y-1.5 text-[13px]" aria-label="Your alerts">
          {alerts.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3">
              <span className="text-text-hi">{describe(a)}</span>
              <button
                type="button"
                className={quiet}
                aria-label={`Delete alert: ${describe(a)}`}
                onClick={() => void remove(a.id)}
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="mt-4 flex flex-wrap items-end gap-2">
        <label className="text-text-mid flex flex-col gap-1 text-[12px]">
          Alert type
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value as "price" | "news" | "filing")}
            className={input}
          >
            <option value="price">Price move</option>
            <option value="news">News on a company or topic</option>
            <option value="filing">New SEC filing</option>
          </select>
        </label>
        <label className="text-text-mid flex flex-col gap-1 text-[12px]">
          {kind === "news" ? "Company or topic (page name, e.g. apple)" : "Symbol"}
          <input
            value={target}
            required
            onChange={(e) => setTarget(e.target.value)}
            placeholder={kind === "news" ? "apple" : "AAPL"}
            className={`${input} w-[200px]`}
          />
        </label>
        {kind === "price" ? (
          <label className="text-text-mid flex flex-col gap-1 text-[12px]">
            Daily move of at least
            <select
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
              className={input}
            >
              {PRICE_THRESHOLDS.map((t) => (
                <option key={t} value={t}>
                  {t}%
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <button type="submit" className={button}>
          Add alert
        </button>
      </form>
      <p aria-live="polite" className="text-text-low mt-2 text-[12px]">
        {note}
      </p>
    </section>
  );
}
