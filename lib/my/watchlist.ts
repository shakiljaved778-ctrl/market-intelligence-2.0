/**
 * v3 Phase 6 (`uxV3`): "My Mizaan" watchlist, kept in this browser only
 * (localStorage). No account, nothing sent anywhere; the page works the same
 * when storage is blocked. PURE helpers plus guarded storage access.
 */
export const WATCHLIST_KEY = "mizaan:watchlist:v1";
export const WATCHLIST_MAX = 20;
/** Symbols shown with prices in the homepage rail (one stored-quote request). */
export const WATCHLIST_API_MAX = 8;

/** PURE: a clean list — upper-case symbols, each once, at most WATCHLIST_MAX. */
export function normalise(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  const out: string[] = [];
  for (const s of list) {
    if (typeof s !== "string") continue;
    const sym = s.trim().toUpperCase();
    if (/^[A-Z0-9.-]{1,12}$/.test(sym) && !out.includes(sym)) out.push(sym);
    if (out.length >= WATCHLIST_MAX) break;
  }
  return out;
}

/** PURE: the list with `symbol` added (at the front) or removed. */
export function toggled(list: string[], symbol: string): string[] {
  const sym = symbol.toUpperCase();
  return list.includes(sym) ? list.filter((s) => s !== sym) : normalise([sym, ...list]);
}

export function loadWatchlist(): string[] {
  try {
    return normalise(JSON.parse(window.localStorage.getItem(WATCHLIST_KEY) ?? "[]"));
  } catch {
    return [];
  }
}

export function saveWatchlist(list: string[]): void {
  try {
    window.localStorage.setItem(WATCHLIST_KEY, JSON.stringify(normalise(list)));
    window.dispatchEvent(new Event("mizaan:watchlist"));
  } catch {
    // Storage blocked: the watchlist is a convenience; nothing breaks.
  }
}
