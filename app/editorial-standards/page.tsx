import Link from "next/link";
import { Prose } from "@/components/layout/Prose";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta(
  "/editorial-standards",
  "Editorial standards",
  "How Mizaan sources, verifies and presents finance and investment news: no fabrication, cited sources, labelled AI, open corrections.",
);

/** Editorial standards (global repositioning §8.1). */
export default function EditorialStandardsPage() {
  return (
    <Prose eyebrow="trust" title="Editorial standards">
      <p>
        Mizaan publishes global markets and finance news with a Gulf edge. These are the
        standards every story, figure and AI-written piece on the site is held to.
      </p>

      <h2>Sourcing</h2>
      <ul>
        <li>
          We ingest only from sources on an allow-list, each with a recorded licence
          note, and we respect each publisher&rsquo;s <code>robots.txt</code>.
        </li>
        <li>
          Primary sources (regulators, central banks, exchanges, official statistics and
          company filings) are weighted above wires and outlets.
        </li>
        <li>
          We never store or republish another publisher&rsquo;s article text. We show a
          headline, a short summary, the outlet, the time and a link; quotes are short,
          attributed and linked.
        </li>
      </ul>

      <h2>Verification</h2>
      <ul>
        <li>
          Every price carries its source, its time and its delay. Where we hold no
          current value, the page says so instead of showing a number.
        </li>
        <li>
          AI-written analysis is published only after an automated check finds every
          figure and named organisation in its cited reports or in our stored market
          data. A piece that fails is held for an editor, not published.
        </li>
        <li>
          When sources disagree on a figure, we say so and attribute each figure; we do
          not choose one silently.
        </li>
      </ul>

      <h2>No fabrication</h2>
      <p>
        We do not invent data, quotes, people, deals, sources or numbers — in our own
        copy, in AI-written text, or in sample data. Sample figures exist only in our
        development environment and never reach the live site.
      </p>

      <h2>How AI is used</h2>
      <p>
        Rankings and clustering are computed by a fixed formula, not by AI. AI writes
        the labelled story summaries, the Mizaan Original and the Mizaan Edge analysis,
        from cited sources only, in scheduled jobs. Every AI-written piece is labelled.
        See <Link href="/ai-methodology">AI methodology</Link> for the details.
      </p>

      <h2>Coverage and balance</h2>
      <p>
        Our homepage and briefings follow a published content mix: half global, half
        Middle East (Qatar, the UAE, Saudi Arabia and the wider region). When there is
        not enough fresh, sourced news for a region, the space goes to the next region
        rather than to older or thinner stories. We do not cover Qatar&rsquo;s politics,
        government or diplomacy, or the Qatar Central Bank.
      </p>

      <h2>Voice</h2>
      <p>
        Neutral, precise and fast: numbers first, context second, opinion labelled. No
        hype, no clickbait, and no buy, sell or hold language.
      </p>

      <h2>Corrections and accountability</h2>
      <p>
        Every story has a &ldquo;Report an error&rdquo; link. We correct material errors
        openly and log them — see <Link href="/corrections">corrections</Link>. The wire
        is overseen by our editor, <Link href="/author/shakil-javed">Shakil Javed</Link>
        .
      </p>

      <p className="text-text-low text-[12px]">
        Related: <Link href="/editorial-policy">editorial policy</Link> ·{" "}
        <Link href="/methodology">methodology</Link> ·{" "}
        <Link href="/data-sources">data sources and latency</Link> ·{" "}
        <Link href="/disclaimer">disclaimer</Link>.
      </p>
    </Prose>
  );
}
