"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isAdminKey } from "@/lib/admin";
import { insertCorrection } from "@/lib/db/queries/corrections";
import { flag } from "@/lib/flags";
import { readCluster } from "@/lib/news/read";

const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,199}$/;

/**
 * v3 Phase 7B (`distV3`): issue a correction (admin queue). Requires the
 * ADMIN_TOKEN key with the form. With a story slug, the headline defaults to
 * that story's and the story page shows the correction; a correction is
 * permanent (no edit or delete).
 */
export async function issueCorrection(form: FormData): Promise<void> {
  const key = String(form.get("key") ?? "");
  if (!flag("distV3") || !isAdminKey(key)) return;
  const rawSlug = String(form.get("slug") ?? "")
    .trim()
    .replace(/^.*\/news\//, "");
  const slug = SLUG_RE.test(rawSlug) ? rawSlug : null;
  const note = String(form.get("note") ?? "")
    .trim()
    .slice(0, 1000);
  let headline = String(form.get("headline") ?? "")
    .trim()
    .slice(0, 200);
  if (!headline && slug) headline = (await readCluster(slug))?.cluster.title ?? "";
  const back = `/admin/corrections?key=${encodeURIComponent(key)}`;
  if (!note || !headline) redirect(`${back}&error=missing`);
  const ok = await insertCorrection({ headline, note, storySlug: slug });
  console.log(
    `[admin] correction ${ok ? "issued" : "FAILED"}${slug ? ` for ${slug}` : ""}`,
  );
  revalidatePath("/corrections");
  if (slug) revalidatePath(`/news/${slug}`);
  redirect(`${back}&${ok ? "issued=1" : "error=save"}`);
}
