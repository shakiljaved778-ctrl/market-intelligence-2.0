import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PLANS } from "@/content/plans";
import {
  AlertsEditor,
  NewsletterPrefs,
  SignInForm,
  WatchlistEditor,
} from "@/components/account/AccountForms";
import { PlanHint } from "@/components/account/PlanHint";
import { PageHeader } from "@/components/layout/PageHeader";
import { TrackOnView } from "@/components/monetise/TrackOnView";
import { currentAccount } from "@/lib/account/session";
import { accountStore } from "@/lib/account/store";
import { flag } from "@/lib/flags";
import { can } from "@/lib/monetise/entitlements";
import { isGoogleConfigured } from "@/lib/providers/google-oauth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your account",
  robots: { index: false, follow: false },
};

const ERRORS: Record<string, string> = {
  expired: "That sign-in link has expired or is not valid. Ask for a new one.",
  used: "That sign-in link was already used. Ask for a new one.",
  google: "Google sign-in did not complete. Try again or use an email link.",
  unavailable: "Sign-in is not available right now. Try again later.",
};

/**
 * Mizaan 2.0 §10.1–10.2 (NEXT_PUBLIC_FLAG_M2_ACCOUNTS): sign in by emailed
 * link, newsletter preferences, the saved watchlist and email alerts.
 */
export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!flag("m2Accounts")) notFound();
  const params = await searchParams;
  const error = typeof params.error === "string" ? ERRORS[params.error] : undefined;
  const session = await currentAccount();

  if (!session) {
    const available = Boolean(await accountStore());
    return (
      <div className="py-8">
        <PageHeader
          kicker="account"
          title="Your account"
          subtitle="Save a watchlist and get email alerts on price moves, news and filings."
        />
        <div className="mt-6 space-y-4">
          {error ? (
            <p role="alert" className="text-text-hi text-[13px]">
              {error}
            </p>
          ) : null}
          {available ? (
            <SignInForm google={isGoogleConfigured()} />
          ) : (
            <p className="text-text-mid text-[14px]">
              Accounts open soon. Until then, your watchlist is kept in this browser on{" "}
              <Link href="/my" className="underline underline-offset-2">
                My Mizaan
              </Link>
              .
            </p>
          )}
        </div>
      </div>
    );
  }

  const { account, store } = session;
  const [watch, alerts] = await Promise.all([
    store.watchlist(account.id),
    store.alerts(account.id),
  ]);
  const plan = PLANS.find((p) => p.id === account.plan) ?? PLANS[0];

  return (
    <div className="py-8">
      {params.welcome === "1" ? <TrackOnView event="account_create" /> : null}
      {params.upgraded === "1" && account.plan !== "free" ? (
        <TrackOnView event="subscribe" props={{ plan: account.plan }} />
      ) : null}
      <PlanHint noAds={can({ plan: account.plan }, "ads.hidden")} />
      <PageHeader kicker="account" title="Your account" subtitle={account.email} />
      <div className="mt-4 flex flex-wrap items-center gap-3 text-[13px]">
        <span className="text-text-mid">
          Plan: <span className="text-text-hi font-medium">{plan?.name ?? "Free"}</span>
          {account.planUntil && account.plan !== "free" ? (
            <> · until {new Date(account.planUntil).toUTCString().slice(5, 16)}</>
          ) : null}
        </span>
        {flag("m2Ws7") ? (
          <Link href="/pricing" className="text-text-hi underline underline-offset-2">
            Compare plans
          </Link>
        ) : null}
        <form action="/api/account/logout" method="post">
          <button
            type="submit"
            className="text-text-mid hover:text-text-hi underline underline-offset-2"
          >
            Sign out
          </button>
        </form>
      </div>
      {params.welcome === "1" ? (
        <p role="status" className="text-text-hi mt-3 text-[13px]">
          Your account is ready.
        </p>
      ) : null}
      {params.upgraded === "1" ? (
        <p role="status" className="text-text-hi mt-3 text-[13px]">
          {account.plan === "free"
            ? "We are waiting for the payment to be confirmed. Refresh in a minute."
            : `Welcome to ${plan?.name ?? "Pro"}.`}
        </p>
      ) : null}
      <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <WatchlistEditor initial={watch} />
        <AlertsEditor initial={alerts} />
        <NewsletterPrefs initial={account.newsletters} />
      </div>
    </div>
  );
}
