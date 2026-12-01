"use server";

import { revalidatePath } from "next/cache";
import { isAdminKey } from "@/lib/admin";
import { setAnalysisStatus, type AnalysisStatus } from "@/lib/db/queries/analyses";

const ALLOWED: readonly AnalysisStatus[] = ["published", "review", "rejected"];

/**
 * Editor decision on one analysis piece (admin review queue). Requires the
 * ADMIN_TOKEN key with the form; anything else is ignored.
 */
export async function decideAnalysis(form: FormData): Promise<void> {
  const key = String(form.get("key") ?? "");
  const slug = String(form.get("slug") ?? "");
  const status = String(form.get("status") ?? "") as AnalysisStatus;
  if (!isAdminKey(key) || !slug || !ALLOWED.includes(status)) return;
  await setAnalysisStatus(slug, status);
  console.log(`[admin] analysis ${slug} -> ${status}`);
  revalidatePath("/admin/analysis");
  revalidatePath("/analysis");
  revalidatePath(`/analysis/${slug}`);
}
