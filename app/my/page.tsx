import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { PageHeader } from "@/components/layout/PageHeader";
import { SavedList } from "@/components/my/SavedList";
import { WatchlistNews } from "@/components/my/WatchlistNews";
import { WatchlistRail } from "@/components/my/WatchlistRail";
import { EmptyState } from "@/components/ui/States";
import { flag } from "@/lib/flags";

/** Personal page: nothing to index, and the content lives in the browser. */
export const metadata: Metadata = {
  title: "My Mizaan",
  robots: { index: false, follow: true },
};

/**
 * v3 Phase 6 B1 (`layoutV3`): My Mizaan — the reader's watchlist with stored
 * prices, the stories that name those symbols, and saved stories. Everything
 * personal stays in this browser (localStorage); no account, nothing sent
 * anywhere except the symbol list, to Mizaan's own read-only APIs.
 */
export default function MyPage() {
  if (!flag("layoutV3")) notFound();
  return (
    <div className="py-8">
      <Breadcrumbs
        items={[
          { name: "Home", path: "/" },
          { name: "My Mizaan", path: "/my" },
        ]}
      />
      <PageHeader
        kicker="My Mizaan"
        title="Your watchlist and saved stories"
        subtitle="Kept in this browser only — no account. Clearing your browser data clears this page."
      />
      {flag("m2Accounts") ? (
        // Mizaan 2.0 §10.1: keep the watchlist with an account instead.
        <p className="text-text-mid mt-3 text-[13px]">
          <Link href="/account" className="text-text-hi underline underline-offset-2">
            Save it to an account
          </Link>{" "}
          to keep it on every device and get email alerts.
        </p>
      ) : null}
      <div className="mt-8 grid grid-cols-1 gap-x-10 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <WatchlistRail
            empty={
              <section aria-labelledby="watchlist-empty-heading" className="mb-10">
                <h2
                  id="watchlist-empty-heading"
                  className="t-h3 font-editorial text-ink mb-3"
                >
                  Your watchlist
                </h2>
                <EmptyState
                  title="No symbols yet"
                  hint="Open any quote page and press “Watch” to follow it here."
                />
                <p className="mt-3 text-[13px]">
                  <Link href="/markets" className="text-brand hover:underline">
                    Browse markets <span aria-hidden>→</span>
                  </Link>
                </p>
              </section>
            }
          />
        </div>
        <div className="lg:col-span-7">
          <WatchlistNews />
          <SavedList />
        </div>
      </div>
    </div>
  );
}
