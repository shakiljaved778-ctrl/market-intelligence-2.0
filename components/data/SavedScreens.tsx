"use client";

import { useEffect, useState } from "react";

/**
 * v3 Phase 2 (`dataV3`): screens saved in this browser only (localStorage) —
 * a name and the screener's query string. Nothing leaves the device; the
 * page works the same when storage is unavailable.
 */
const KEY = "mizaan:screens:v1";
interface Saved {
  name: string;
  query: string;
}

function load(): Saved[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    const v: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(v)
      ? v.filter(
          (s): s is Saved =>
            typeof s === "object" &&
            s !== null &&
            typeof (s as Saved).name === "string" &&
            typeof (s as Saved).query === "string",
        )
      : [];
  } catch {
    return [];
  }
}

function store(list: Saved[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(list.slice(0, 20)));
  } catch {
    // Storage blocked: saving is a convenience, the page still works.
  }
}

export function SavedScreens({ query }: { query: string }) {
  const [list, setList] = useState<Saved[]>([]);
  const [name, setName] = useState("");
  useEffect(() => setList(load()), []);
  const save = () => {
    const n = name.trim() || `Screen ${list.length + 1}`;
    const next = [{ name: n, query }, ...list.filter((s) => s.name !== n)];
    setList(next);
    store(next);
    setName("");
  };
  const remove = (n: string) => {
    const next = list.filter((s) => s.name !== n);
    setList(next);
    store(next);
  };
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px]">
      <label className="sr-only" htmlFor="screen-name">
        Name this screen
      </label>
      <input
        id="screen-name"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Name this screen"
        maxLength={40}
        className="border-line bg-surface text-text-hi min-h-[36px] rounded-[8px] border px-2"
      />
      <button
        type="button"
        onClick={save}
        className="btn btn-ghost min-h-[36px] text-[12px]"
      >
        Save in this browser
      </button>
      {list.map((s) => (
        <span
          key={s.name}
          className="border-hairline inline-flex items-center gap-1 rounded-full border px-3 py-1"
        >
          <a
            href={`/markets/screener${s.query ? `?${s.query}` : ""}`}
            className="text-ink-2 hover:text-brand"
          >
            {s.name}
          </a>
          <button
            type="button"
            onClick={() => remove(s.name)}
            aria-label={`Delete saved screen ${s.name}`}
            className="text-ink-4 hover:text-ink"
          >
            ×
          </button>
        </span>
      ))}
    </div>
  );
}
