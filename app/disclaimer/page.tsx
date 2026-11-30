import Link from "next/link";
import { Prose } from "@/components/layout/Prose";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta(
  "/disclaimer",
  "Disclaimer",
  "Mizaan is information only, not investment advice. Market data may be delayed; AI-written text may contain errors.",
);

/** Disclaimer (global repositioning §8.1). */
export default function DisclaimerPage() {
  return (
    <Prose eyebrow="trust" title="Disclaimer">
      <h2>Not investment advice</h2>
      <p>
        Everything on Mizaan is general information. Nothing on the site is a
        recommendation to buy, sell or hold any security or other instrument, or advice
        suited to your circumstances. Mizaan does not hold client money, provide custody
        or execute trades. Speak to a licensed adviser before making investment
        decisions.
      </p>

      <h2>Data may be delayed</h2>
      <p>
        Prices and market values may be delayed, end-of-day or daily, and some markets
        are shown through funds that track them rather than the index itself. Each value
        states its source, time and delay. See{" "}
        <Link href="/data-sources">data sources and latency</Link>.
      </p>

      <h2>AI-written content</h2>
      <p>
        Story summaries, the Mizaan Original and Mizaan Edge analysis are written by AI
        from cited sources and checked automatically, but may still contain errors.
        Verify against the original sources linked beside each piece.
      </p>

      <h2>No warranty</h2>
      <p>
        Content is provided as is, without warranty of accuracy, completeness or
        timeliness. See also the <Link href="/terms">terms of use</Link>.
      </p>
    </Prose>
  );
}
