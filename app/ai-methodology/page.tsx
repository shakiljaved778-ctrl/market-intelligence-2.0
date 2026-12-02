import Link from "next/link";
import { Prose } from "@/components/layout/Prose";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta(
  "/ai-methodology",
  "AI methodology",
  "What AI does at Mizaan, what it does not do, and how every AI-written figure and name is checked before publication.",
);

/** AI methodology (global repositioning §8.1). */
export default function AiMethodologyPage() {
  return (
    <Prose eyebrow="trust" title="AI methodology">
      <h2>What AI writes</h2>
      <ul>
        <li>
          <strong>Story summaries</strong>: a short original article on each story, from
          that story&rsquo;s reports.
        </li>
        <li>
          <strong>The Mizaan Original</strong>: an overview of the global markets day,
          every 12 hours, from the top reports.
        </li>
        <li>
          <strong>Mizaan Edge analysis</strong>: two to four pieces a day on stories
          reported by at least two sources wherever possible (a piece from a single
          report says so in its source count), structured as key takeaways, what
          happened, why it matters, a Gulf impact lens (for global stories) or a global
          lens (for Gulf stories), and what to watch next.
        </li>
        <li>
          <strong>Short headlines</strong>: a source headline longer than 12 words is
          shown in a shorter form. The AI shortens it using only that headline and its
          summary; a check confirms every name, number and outcome is in the source, or
          the source headline is trimmed instead. The source&rsquo;s own headline is
          listed with its report on the story page.
        </li>
      </ul>
      <p>
        All are written by open-weight models run on Groq, in scheduled jobs, and
        stored; nothing is generated while you load a page. Each piece records the model
        that wrote it.
      </p>

      <h2>What AI does not do</h2>
      <ul>
        <li>It does not rank, cluster or select stories: a fixed formula does.</li>
        <li>
          It does not produce market figures. Prices, changes, market-reaction values,
          impact levels, briefings, the Evening Wrap and the Weekly Outlook are computed
          from stored data.
        </li>
        <li>It does not copy source text, and it does not give investment advice.</li>
      </ul>

      <h2>How facts are checked</h2>
      <p>
        The model is given only the cited reports and stored market values. Before an
        analysis piece is published, an automated check confirms that:
      </p>
      <ul>
        <li>every number appears in those reports or values;</li>
        <li>every named institution and multi-word name appears in them;</li>
        <li>no run of eight or more words is copied from a report;</li>
        <li>every quoted phrase appears in those reports;</li>
        <li>
          no forecast or hedged speculation (&ldquo;is expected to&rdquo;,
          &ldquo;could&rdquo;, &ldquo;may&rdquo;) is used that the reports do not use
          (such sentences are removed);
        </li>
        <li>where sources state different figures, the piece states each of them;</li>
        <li>all required sections are present.</li>
      </ul>
      <p>
        A piece that fails after one rewrite is held in a review queue and is shown only
        if an editor checks and publishes it; an editor can also withdraw a published
        piece. Story summaries and the Original are also checked automatically for
        figures and institutions that their sources do not contain, and for excluded
        topics.
      </p>

      <h2>Labels</h2>
      <p>
        Analysis pieces carry the label &ldquo;AI-generated analysis · Sources cited ·
        Not investment advice.&rdquo; Summaries and the Original are labelled as
        AI-written, with their sources listed and linked. Verify against the originals
        before relying on any of it, and <Link href="/corrections">report errors</Link>.
      </p>
      <p className="text-text-low text-[12px]">
        Related: <Link href="/ai-disclosure">AI disclosure</Link> ·{" "}
        <Link href="/editorial-standards">editorial standards</Link>.
      </p>
    </Prose>
  );
}
