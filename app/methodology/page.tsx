import Link from "next/link";
import { canonical } from "@/lib/seo";
import { Prose } from "@/components/layout/Prose";
import { QAR_PER_USD, pegReviewedOn } from "@/lib/currency/peg";
import { SHARIAH_STANDARD } from "@/content/shariah-standard";
import { SP500_AS_OF } from "@/content/us-large-caps";
import { flag } from "@/lib/flags";
import { WALL_STREET_CONFIG } from "@/lib/news/wall-street";
import { FRONT_PAGE_CONFIG } from "@/lib/news/front-page";

export const metadata = {
  title: "Methodology",
  description:
    "How Mizaan works: where data comes from, how stories are clustered and ranked, what 'computed' means, and what delays apply.",
  alternates: { canonical: canonical("/methodology") },
};

export default function MethodologyPage() {
  return (
    <Prose eyebrow="how mizaan works" title="Methodology" updated="27 November 2026">
      <p>
        Mizaan is <strong>algorithmically curated market intelligence</strong>. The
        signal — clustering, ranking, entity extraction and the session recaps — is
        computed <strong>deterministically</strong> from data we hold. No generative AI
        model is involved: clustering compares headlines with a small text-similarity
        function computed on our own servers (no outside model or service), and ranking
        is the fixed formula below. On top of that, each story carries an{" "}
        <strong>AI-written summary</strong>: original prose synthesised from the
        story&rsquo;s facts and its cited sources, clearly labelled and never copied
        from source articles. Rankings are facts about coverage; summaries are AI
        interpretation — we keep the two visibly distinct, and the iris accent marks
        what we computed.
      </p>
      <p>
        AI summaries can be wrong. They are informational only, not investment advice,
        and every one links the underlying sources so you can verify.
      </p>

      <h2>Where the data comes from</h2>
      <p>
        Market prices, reference rates and economic series come from third-party data
        providers, fetched on a schedule and stored — a page never calls a provider
        directly. Each figure is shown with the provider&rsquo;s name and the time it
        refers to. When we hold no real value for something, the page says so; we do not
        fill the gap with a placeholder or an estimate. News is aggregated from official
        RSS and API feeds listed in our source registry, weighted heavily toward
        regulators, central banks, exchanges and statistics authorities. Every source
        carries an explicit licence note, and we store{" "}
        <strong>headlines, short deks (≤ 40 words), timestamps and links only</strong> —
        never the body of a third-party article.
      </p>

      <h2>How clustering works</h2>
      <p>
        Every incoming headline is classified against committed dictionaries (tickers,
        entities, topics) and embedded locally. We then group headlines that describe
        the same event within a rolling 48-hour window, using semantic similarity plus a
        boost when stories share the same tickers or entities. Two reports merge only
        when they share a ticker or a named entity, or their wording is nearly
        identical. One central-bank decision covered by nine outlets becomes{" "}
        <strong>one</strong> cluster, not nine. A cluster&rsquo;s title is always the
        headline of its highest-trust source — we never synthesise a title.
      </p>

      <h2>How the importance score is calculated</h2>
      <p>The 0–100 score is a fixed, weighted formula. The weights are:</p>
      <ul>
        <li>
          <strong>Distinct source count (40%)</strong> — how many independent outlets
          cover the story, on a log scale. This is the single strongest signal, and we
          show it on every cluster.
        </li>
        <li>
          <strong>Source tier (20%)</strong> — regulators, central banks and primary
          sources count 1.0, news wires 0.7 and other outlets 0.55.
        </li>
        <li>
          <strong>Market impact (25%)</strong> — the largest move among the instruments
          the story concerns, scaled so that a 5% move counts in full.
        </li>
        <li>
          <strong>Primary-source presence (15%)</strong> — a bonus when a regulator or
          central bank is among the sources.
        </li>
      </ul>
      <p>
        The result is multiplied by a recency factor that halves every 18 hours but
        never falls below 18%, so heavily covered news doesn&rsquo;t vanish the moment
        it ages.
      </p>

      {flag("frontPageGate") ? (
        <>
          <h2>How Top stories are chosen</h2>
          <p>
            The importance score above is kept and shown on story pages. Top stories and
            Editor&rsquo;s Picks use a second, stricter set of rules, so a routine
            notice cannot lead the page just because it came from an official feed.
          </p>
          <ul>
            <li>
              A story must be about a market-moving event: central banks and rates,
              inflation, jobs and growth, moves in shares, oil, gold, currencies or
              bonds, tariffs, sanctions and war risk, large deals (from $
              {FRONT_PAGE_CONFIG.thresholds.dealUsdBn} billion, or $
              {Math.round(FRONT_PAGE_CONFIG.thresholds.gccDealUsdBn * 1000)} million in
              the Gulf) and IPOs (from $
              {Math.round(FRONT_PAGE_CONFIG.thresholds.ipoUsdBn * 1000)} million),
              large-company results, bank stress, major regulation, AI and chips, or
              major Gulf policy, sovereign-fund, energy or exchange news.
            </li>
            <li>
              {FRONT_PAGE_CONFIG.minIndependentSources > 1
                ? `It must be reported by at least ${FRONT_PAGE_CONFIG.minIndependentSources} independent organisations, or announced by an official source when the event itself is major (a rate decision, a key data release, a tariff or sanction).`
                : "Stories reported by more independent organisations rank higher; a single report can qualify only when the event itself is market-moving."}
            </li>
            <li>
              It must be in English, and its headline must match the reports it is built
              from.
            </li>
            <li>
              Astronomy, sport, awards, routine auctions and notices, and small press
              releases never appear there; they keep their own sections.
            </li>
          </ul>
          <p>
            Eligible stories are ranked out of 100: the kind of event and its reach (
            {FRONT_PAGE_CONFIG.weights.eventClass}), how many independent outlets cover
            it ({FRONT_PAGE_CONFIG.weights.outlets}), how fast coverage is growing (
            {FRONT_PAGE_CONFIG.weights.traction}) and the size of the move in a linked
            market ({FRONT_PAGE_CONFIG.weights.move}). Economic and geopolitical stories
            lose half their weight in {FRONT_PAGE_CONFIG.halfLifeHours.macro} hours,
            company news in {FRONT_PAGE_CONFIG.halfLifeHours.corporate}; a new report on
            a running story counts as fresh. The lead is always an international story,
            at least one Gulf story follows, and no more than{" "}
            {FRONT_PAGE_CONFIG.top.maxPerClass} stories share one kind of event. When
            fewer stories qualify, fewer are shown.
          </p>
        </>
      ) : null}

      <h2>How often it updates</h2>
      <ul>
        <li>
          <strong>News:</strong> every 30 minutes, around the clock — new headlines are
          fetched, clustered and ranked in the same run.
        </li>
        <li>
          <strong>US shares, index funds and crypto:</strong> every 15 minutes during
          the US session (09:25–16:15 New York time), hourly otherwise. Prices are
          delayed or end-of-day, as stated beside each one; they are not real-time.
        </li>
        <li>
          <strong>Currencies:</strong> the European Central Bank&rsquo;s daily reference
          rates, shown with their fixing date.
        </li>
        <li>
          <strong>Economic series and energy prices:</strong> checked every 6 hours;
          each shows the date of its latest official observation.
        </li>
        <li>
          <strong>Official videos:</strong> each channel&rsquo;s newest upload, checked
          every 6 hours.
        </li>
        <li>
          <strong>Gulf exchanges (QSE, Tadawul, ADX, DFM):</strong> no prices are shown
          yet. They will appear once a licensed data feed is in place.
        </li>
      </ul>

      {flag("seoV3") ? (
        <>
          {/* v3 Phase 7A (seoV3, brief §12.3): movers, classification, AI and review. */}
          <h2>Biggest movers</h2>
          <p>
            The Wall Street movers list ranks the S&amp;P 500 companies (the published
            constituent list as of {SP500_AS_OF}) for which Mizaan holds a stored quote,
            by the size of their move in either direction. A quote older than{" "}
            {WALL_STREET_CONFIG.moverMaxAgeHours} hours is left out, because its move is
            not today&rsquo;s, and at most {WALL_STREET_CONFIG.moversCount} are shown. A
            company with no stored quote cannot appear, however much it moved.
          </p>

          <h2>How stories are classified</h2>
          <p>
            Every story&rsquo;s section (markets, economy, technology and so on), its
            topics, the companies and institutions it names and its region are worked
            out by fixed rules: keyword and name lists kept in the site&rsquo;s
            configuration, and the region registered for each source. No AI model is
            involved, and the same story is always classified the same way. Excluded
            topics are removed by the same kind of rule.
          </p>

          <h2>AI models and human review</h2>
          <p>
            AI writes four things: story summaries, the Mizaan Original (an overview of
            the markets day, every 12 hours), Mizaan Edge analysis pieces and shortened
            headlines. They are written by open-weight models run on Groq, for example
            OpenAI&rsquo;s gpt-oss-120b and Meta&rsquo;s Llama 3.3 70B, in scheduled
            jobs. The model that wrote each piece is stored with it; under a story
            summary it is shown in &ldquo;How this was made&rdquo;.
          </p>
          <p>
            Every AI-written piece is checked automatically before it is published.
            Summaries, the Original and shortened headlines are published without an
            editor reading them first. An Edge analysis piece that fails its checks
            waits for an editor, who can also withdraw a published piece. The full list
            of checks is on <Link href="/ai-methodology">AI methodology</Link>.
            Rankings, market figures and recaps are never written by AI.
          </p>
        </>
      ) : null}

      <h2>What &ldquo;computed&rdquo; means</h2>
      <p>
        Our session recaps and the per-instrument &ldquo;how it moved&rdquo; blocks are
        written by a deterministic template engine from stored closing prices — the same
        inputs always produce the same words. The engine chooses its sentence form from
        the shape of the data (a streak, a reversal, a new high or low), never asserts a
        cause the data doesn&rsquo;t support, and says less rather than padding with
        filler. Because each recap is reproducible from its stored inputs, you can
        always trace a sentence back to the figures behind it. A session recap is
        published only when at least 80% of the US equities we track have a closing
        price for that session; otherwise none is published for that day.
      </p>

      <h2>Shariah screening</h2>
      {SHARIAH_STANDARD.published ? (
        <>
          <p>
            Where a Shariah status is shown, it is the result of a rule-based financial
            screen against <strong>{SHARIAH_STANDARD.name}</strong>. It is not a fatwa
            and not investment advice. A company fails if its core business is{" "}
            {SHARIAH_STANDARD.prohibitedActivities
              .map((a) => a.replace(/_/g, " "))
              .join(", ")}
            , or if any ratio below exceeds its limit. If a figure needed for a ratio
            has not been reported, the status is &ldquo;insufficient data&rdquo; — we
            never estimate a missing figure. Each status shows the date and source of
            the financial statements it is based on.
          </p>
          <ul>
            {SHARIAH_STANDARD.ratios.map((r) => (
              <li key={r.id}>
                {r.label}: at most {Math.round(r.max * 100)}%
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>
          Mizaan does not currently show a Shariah-compliance status for any instrument.
          A screen will be published here — the standard applied, the financial ratios
          and thresholds, and the date of the underlying data — before any status
          appears on the site. It will be a rule-based screen, not a fatwa.
        </p>
      )}

      <h2>Delays and currency</h2>
      <p>
        Every price states its source, the time it refers to and, where the feed is
        delayed or end-of-day, that too. US equity and crypto prices are refreshed
        through the day; a price shown outside trading hours is the last close, and is
        labelled as such. FX figures are the European Central Bank&rsquo;s daily
        reference rates, not live quotes. Energy benchmarks are daily prices published
        by the US Energy Information Administration. We do not yet have a licensed data
        feed for the Gulf exchanges (QSE, Tadawul, ADX, DFM), so we show no prices or
        index levels for them. All values are stored in USD; QAR is a presentation
        conversion at the official peg of <strong>{QAR_PER_USD} QAR = 1 USD</strong>{" "}
        (reviewed {pegReviewedOn}). Percentages, ratios and index levels are
        currency-neutral and are never converted.
      </p>

      <p>
        Questions about a specific number? Most figures link back to their source or
        their instrument. Start from <Link href="/news">the wire</Link> or{" "}
        <Link href="/markets">markets</Link>.
      </p>
    </Prose>
  );
}
