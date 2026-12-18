import { isDbConfigured } from "@/lib/db/client";
import { isDemoMode } from "@/lib/demo/mode";
import { accountsSecret } from "./tokens";
import type { AccountStore } from "./types";

/**
 * Mizaan 2.0 §10.1: the account store in use — Postgres when configured, an
 * in-memory store in the demo build, otherwise none (accounts unavailable,
 * and the account page says so).
 */
export async function accountStore(): Promise<AccountStore | null> {
  if (!accountsSecret()) return null;
  if (isDbConfigured()) {
    const { dbAccountStore } = await import("@/lib/db/queries/accounts");
    return dbAccountStore;
  }
  if (isDemoMode()) {
    const { memoryStore } = await import("./memory-store");
    return memoryStore;
  }
  return null;
}
