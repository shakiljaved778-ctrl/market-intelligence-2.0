import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { z } from "zod";
import type { EditorsPin } from "@/lib/news/desks";

/**
 * Editor's Picks pins (front page enhancement, m3Desks):
 * content/editors-picks.yaml. Every pin names an exact story slug and an
 * expiry; an invalid file means no pins (the ranking rules choose).
 */
const PinSchema = z.object({
  slug: z.string().min(1),
  until: z
    .string()
    .refine((s) => Number.isFinite(Date.parse(s)), "until must be a date"),
});

let cache: EditorsPin[] | null = null;

export function editorsPins(): EditorsPin[] {
  if (cache) return cache;
  try {
    const raw = parse(
      readFileSync(join(process.cwd(), "content", "editors-picks.yaml"), "utf8"),
    ) as { pins?: unknown };
    cache = z.array(PinSchema).parse(raw?.pins ?? []);
  } catch (err) {
    console.error("[editors-picks] content/editors-picks.yaml is invalid:", err);
    cache = [];
  }
  return cache;
}
