import { timingSafeEqual } from "node:crypto";

/**
 * Admin pages (global repositioning: /admin/mix, /admin/analysis) open only
 * with ?key=<ADMIN_TOKEN>. Without the variable, or with a wrong key, they do
 * not exist (the page 404s). Server-side only.
 */
export function isAdminKey(key: string | undefined | null): boolean {
  const token = process.env.ADMIN_TOKEN;
  if (!token || !key) return false;
  const a = Buffer.from(key);
  const b = Buffer.from(token);
  return a.length === b.length && timingSafeEqual(a, b);
}
