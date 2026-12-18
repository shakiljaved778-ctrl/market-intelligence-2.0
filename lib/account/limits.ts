import {
  DEFAULT_LIST,
  FREE_ALERTS,
  NEWSLETTERS,
  PAID_MAX_ALERTS,
  PAID_MAX_LISTS,
  PAID_MAX_SYMBOLS,
  PRICE_THRESHOLDS,
} from "@/content/account";
import { FREE_WATCHLIST_SYMBOLS } from "@/content/plans";
import { can, type Viewer } from "@/lib/monetise/entitlements";
import type { Alert, AlertKind, WatchItem } from "./types";

/**
 * Mizaan 2.0 §10.2: what an account may hold, decided through `can()`.
 * PURE — the APIs call these before writing anything.
 */

const SYMBOL = /^[A-Z0-9.\-^=]{1,15}$/;
const ENTITY = /^[a-z0-9-]{1,80}$/;
const LIST = /^[\p{L}\p{N} '&.-]{1,40}$/u;

/** Upper-case symbols, each once, invalid ones dropped, order kept. */
export function cleanSymbols(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  for (const s of input) {
    if (typeof s !== "string") continue;
    const sym = s.trim().toUpperCase();
    if (SYMBOL.test(sym) && !out.includes(sym)) out.push(sym);
  }
  return out;
}

export function cleanListName(name: unknown): string | null {
  if (typeof name !== "string") return DEFAULT_LIST;
  const n = name.trim().replace(/\s+/g, " ");
  if (n === "") return DEFAULT_LIST;
  return LIST.test(n) ? n : null;
}

export type WatchCheck = { ok: true } | { ok: false; reason: string };

/** May `viewer` save `symbols` to `list`, given what is saved already? */
export function checkWatchlist(
  viewer: Viewer,
  current: WatchItem[],
  list: string,
  symbols: string[],
): WatchCheck {
  const paid = can(viewer, "watchlist.unlimited");
  const lists = new Set(current.map((w) => w.list));
  lists.add(list);
  if (!paid && (list !== DEFAULT_LIST || lists.size > 1))
    return {
      ok: false,
      reason: "A free account has one watchlist. More lists come with Pro.",
    };
  if (paid && lists.size > PAID_MAX_LISTS)
    return { ok: false, reason: `At most ${PAID_MAX_LISTS} lists.` };
  const max = paid ? PAID_MAX_SYMBOLS : FREE_WATCHLIST_SYMBOLS;
  if (symbols.length > max)
    return {
      ok: false,
      reason: paid
        ? `At most ${max} symbols in a list.`
        : `A free watchlist holds ${max} symbols. More come with Pro.`,
    };
  return { ok: true };
}

export interface AlertInput {
  kind: AlertKind;
  target: string;
  thresholdPct: number | null;
}

export type AlertCheck =
  | { ok: true; alert: AlertInput }
  | { ok: false; reason: string };

/** Validate a new alert and the account's allowance. */
export function checkAlert(viewer: Viewer, current: Alert[], raw: unknown): AlertCheck {
  if (typeof raw !== "object" || raw === null)
    return { ok: false, reason: "Bad request." };
  const r = raw as Record<string, unknown>;
  const kind = r.kind;
  if (kind !== "price" && kind !== "news" && kind !== "filing")
    return { ok: false, reason: "Choose a price, news or filing alert." };
  const rawTarget = typeof r.target === "string" ? r.target.trim() : "";
  let target: string;
  let thresholdPct: number | null = null;
  if (kind === "news") {
    target = rawTarget.toLowerCase();
    if (!ENTITY.test(target))
      return { ok: false, reason: "Choose a company or topic page." };
  } else {
    target = rawTarget.toUpperCase();
    if (!SYMBOL.test(target))
      return { ok: false, reason: "Enter a symbol, such as AAPL." };
  }
  if (kind === "price") {
    const t = Number(r.thresholdPct);
    if (!PRICE_THRESHOLDS.includes(t as (typeof PRICE_THRESHOLDS)[number]))
      return { ok: false, reason: `Choose a move of ${PRICE_THRESHOLDS.join(", ")}%.` };
    thresholdPct = t;
  }
  if (
    current.some(
      (a) => a.kind === kind && a.target === target && a.thresholdPct === thresholdPct,
    )
  )
    return { ok: false, reason: "You already have this alert." };
  const max = can(viewer, "alerts") ? PAID_MAX_ALERTS : FREE_ALERTS;
  if (current.length >= max)
    return {
      ok: false,
      reason: can(viewer, "alerts")
        ? `At most ${max} alerts.`
        : `A free account keeps ${max} alerts. More come with Pro.`,
    };
  return { ok: true, alert: { kind, target, thresholdPct } };
}

/** Newsletter ids kept to the known lists. */
export function cleanNewsletters(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const known = new Set<string>(NEWSLETTERS.map((n) => n.id));
  return [
    ...new Set(input.filter((x): x is string => typeof x === "string" && known.has(x))),
  ];
}
