/**
 * v3 Phase 6 B1 (`layoutV3`): saved stories for "My Mizaan", kept in this
 * browser only (localStorage). We keep the slug and the headline as shown, so
 * the list renders without a request; the story page itself stays the source
 * (and still 404s if a story is later excluded). PURE helpers plus guarded
 * storage access, like the watchlist.
 */
export const SAVED_KEY = "mizaan:saved:v1";
export const SAVED_MAX = 50;
export const SAVED_EVENT = "mizaan:saved";

export interface SavedStory {
  slug: string;
  title: string;
  /** ISO time the reader saved it. */
  savedAt: string;
}

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,199}$/;

/** PURE: a clean list — valid entries, each slug once, newest first, capped. */
export function normaliseSaved(list: unknown): SavedStory[] {
  if (!Array.isArray(list)) return [];
  const out: SavedStory[] = [];
  const seen = new Set<string>();
  for (const v of list) {
    if (!v || typeof v !== "object") continue;
    const { slug, title, savedAt } = v as Record<string, unknown>;
    if (typeof slug !== "string" || !SLUG_RE.test(slug) || seen.has(slug)) continue;
    if (typeof title !== "string" || title.trim() === "") continue;
    const at =
      typeof savedAt === "string" && !Number.isNaN(Date.parse(savedAt))
        ? savedAt
        : null;
    if (!at) continue;
    seen.add(slug);
    out.push({ slug, title: title.trim().slice(0, 200), savedAt: at });
    if (out.length >= SAVED_MAX) break;
  }
  return out;
}

/** PURE: the list with this story added (at the front) or removed. */
export function toggledSaved(
  list: SavedStory[],
  story: { slug: string; title: string },
  now: Date = new Date(),
): SavedStory[] {
  if (list.some((s) => s.slug === story.slug)) {
    return list.filter((s) => s.slug !== story.slug);
  }
  return normaliseSaved([{ ...story, savedAt: now.toISOString() }, ...list]);
}

export function loadSaved(): SavedStory[] {
  try {
    return normaliseSaved(JSON.parse(window.localStorage.getItem(SAVED_KEY) ?? "[]"));
  } catch {
    return [];
  }
}

export function saveSaved(list: SavedStory[]): void {
  try {
    window.localStorage.setItem(SAVED_KEY, JSON.stringify(normaliseSaved(list)));
    window.dispatchEvent(new Event(SAVED_EVENT));
  } catch {
    // Storage blocked: saving is a convenience; nothing breaks.
  }
}
