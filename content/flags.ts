import type { FlagName } from "@/lib/flags";

/**
 * Repo switch file (owner decision, 2026-12-14). A setting listed here as
 * `true` is ON in every build, whatever the Vercel environment variables say:
 * switching a feature on or off is a one-line PR, merged by the owner.
 *
 * Why: the NEXT_PUBLIC_FLAG_* variables set in Vercel did not reach the
 * production builds (/api/health showed "flags": [] after three redeploys).
 *
 * Rules:
 * - `true` here = on. Remove the line (or set `false`) to fall back to the
 *   environment variable, which still works as before.
 * - Change this file only with the owner's say-so; /api/health lists what
 *   the live build has on.
 */
export const REPO_SWITCHES: Partial<Record<FlagName, boolean>> = {
  // Mizaan 2.0, switched on by the owner (2026-12-11, traffic-first rollout).
  m2Ws1: true,
  m2Ws2: true,
  m2Ws3: true,
  m2Ws4: true,
  m2Ws5: true,
  m2Ws6: true,
  m2Ws8: true,
  m2Analytics: true,
  // Deliberately OFF: m2Ws7 (plans, paywall, ads), m2Payments, m2Accounts,
  // m2Pro (theme), m2Ask — owner decision 2026-12-11: traffic first, no Pro.
  // Front page v2 (feat/front-page-v2): off until its phases are approved.
  frontPageV2: false,
  // Front page v2 Phase 2: generate Mizaan Briefs for the Lead Stack in the
  // cluster job (Groq free tier, at most 6 a run, only when facts change).
  // On (owner, 2026-12-15) so briefs exist before the new homepage is shown.
  frontPageBriefs: true,
  // Financial lead rule (owner request, 2026-12-17): the first two or three
  // homepage stories are the most impactful GLOBAL financial news (IPOs, big
  // deals and bank mergers, blue-chip results). Set to false to roll back.
  financialLead: true,
  // Front page enhancement (Dec 2026): all OFF until the owner approves each
  // phase's gate (feat/front-page-enhancement).
  m3Brand: true, // owner, 18 Dec 2026
  m3Charts: false,
  m3Desks: true, // owner, 18 Dec 2026
  m3Video: false,
  m3Funds: false,
  m3Sharia: false,
  // Upgrade brief (2 Jan 2027), Workstream A: the front-page gate and score.
  // OFF until the owner approves the 7-day replay.
  frontPageGate: true, // owner, 2 Jan 2027
};
