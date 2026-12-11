import Link from "next/link";
import { notFound } from "next/navigation";
import { Prose } from "@/components/layout/Prose";
import { NowRowList } from "@/components/market/NowRowList";
import { readReactionRows } from "@/components/market/MarketReaction";
import { getDisplayCurrency } from "@/lib/currency/server";
import { flag } from "@/lib/flags";
import { sessionFor } from "@/lib/format/session";
import { readWire } from "@/lib/news/read";
import { pageMeta } from "@/lib/seo";
import { eveningWrapStories, type WrapStory } from "@/lib/wraps";
import { briefEntries } from "@/lib/briefing-body";
import { BriefEntries } from "@/components/news/BriefEntries";

export const metadata = {
  ...pageMeta(
    "/briefing/evening",
    "Evening Wrap",
    "The US session so far, oil and FX, the day's stories and what stands before the next Gulf open — every figure stored, with its source and time.",
  ),
  openGraph: { images: [{ url: "/api/og/markets", width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image" as const, images: ["/api/og/markets"] },
};

export const dynamic = "force-dynamic";

const TIME = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Qatar",
  dateStyle: "medium",
  timeStyle: "short",
});

function Stories({ list }: { list: WrapStory[] }) {
  return (
    <ol>
      {list.map((s) => (
        <li key={s.slug}>
          <Link href={`/news/${s.slug}`}>{s.title}</Link>{" "}
          <span className="text-text-low">
            · {s.sourceCount} {s.sourceCount === 1 ? "source" : "sources"}
          </span>
        </li>
      ))}
    </ol>
  );
}

/**
 * Evening Wrap (global repositioning §6.3; owner decision 2026-11-30: stored
 * data, no AI). Live from stored values when opened; sections with no stored
 * value are left out.
 */
export default async function EveningWrapPage() {
  if (!flag("globalV2")) notFound();
  const now = Date.now();
  const currency = await getDisplayCurrency();
  const [us, europe, energyFx, gulfRef, wire] = await Promise.all([
    readReactionRows(["SPY", "DIA", "QQQ", "IWM"], currency),
    readReactionRows(["EWU", "EWG"], currency),
    readReactionRows(["BRENT", "WTI", "NATGAS", "US10Y", "EURUSD", "USDJPY"], currency),
    readReactionRows(["USDQAR", "USDSAR", "USDAED"], currency),
    readWire(),
  ]);
  const stories = eveningWrapStories(wire, now);
  // Mizaan 2.0 (§8.7): today's top stories in full (no AI text on this page).
  const todayEntries = flag("m2Ws5")
    ? await briefEntries(stories.today.map((s) => s.slug))
    : [];
  const nyse = sessionFor("NYSE", new Date(now));
  const gcc = [
    ["QSE", "Doha"],
    ["TADAWUL", "Riyadh"],
    ["ADX", "Abu Dhabi"],
    ["DFM", "Dubai"],
  ].map(([code, label]) => `${label}: ${sessionFor(code!, new Date(now)).label}`);

  return (
    <Prose
      eyebrow="evening wrap"
      title="Evening Wrap"
      updated={`${TIME.format(new Date(now))} Doha`}
    >
      <p>
        Built from Mizaan&rsquo;s stored market data and ranked stories when you open
        this page. No AI text; every figure carries its source and time.
      </p>

      {us.length > 0 ? (
        <>
          <h2>US session · {nyse.label}</h2>
          <NowRowList rows={us} />
        </>
      ) : null}

      {europe.length > 0 ? (
        <>
          <h2>Europe, via US-listed country funds</h2>
          <p className="text-text-low text-[12px]">
            Mizaan has no European exchange feed; these are the prices of funds that
            track each country&rsquo;s market, traded in New York.
          </p>
          <NowRowList rows={europe} />
        </>
      ) : null}

      {energyFx.length > 0 ? (
        <>
          <h2>Oil, rates and FX</h2>
          <NowRowList rows={energyFx} />
        </>
      ) : null}

      <h2>Before the next Gulf open</h2>
      <p>{gcc.join(" · ")}.</p>
      {gulfRef.length > 0 ? <NowRowList rows={gulfRef} /> : null}
      {stories.gulf.length > 0 ? (
        <>
          <p>Gulf stories from today:</p>
          <Stories list={stories.gulf} />
        </>
      ) : null}

      <h2>Today&rsquo;s stories</h2>
      {stories.today.length === 0 ? (
        <p className="text-text-low">No ranked stories since 07:00 Doha time yet.</p>
      ) : todayEntries.length > 0 ? (
        <BriefEntries entries={todayEntries} ai={false} />
      ) : (
        <Stories list={stories.today} />
      )}

      <p className="text-text-low text-[12px]">
        Stories since 07:00 Doha time, selected by the content mix (global and Middle
        East). Rankings are computed; story summaries are AI-written from cited sources.
        Informational only, not investment advice. See also the{" "}
        <Link href="/briefing">morning briefing</Link> and the{" "}
        <Link href="/briefing/outlook">weekly outlook</Link>.
      </p>
    </Prose>
  );
}
