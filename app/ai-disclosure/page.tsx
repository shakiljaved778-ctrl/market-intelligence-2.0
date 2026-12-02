import Link from "next/link";
import { Prose } from "@/components/layout/Prose";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta(
  "/ai-disclosure",
  "AI disclosure",
  "Exactly what AI does and does not do at Mizaan: it writes story summaries from cited sources; it does not rank stories or compute the numbers.",
);

export default function AiDisclosurePage() {
  return (
    <Prose eyebrow="transparency" title="AI disclosure">
      <p>
        We use AI in one specific, labelled way, and we are explicit about its limits.
      </p>

      <h2>What AI does</h2>
      <ul>
        <li>
          Writes the short <strong>summary</strong> on each story — original prose
          synthesised from that story&rsquo;s facts and its cited sources.
        </li>
        <li>
          Writes the <strong>Mizaan Original</strong> overview and the{" "}
          <strong>Mizaan Edge analysis</strong> pieces, each from cited reports (two or
          more wherever possible). An analysis piece is published only after an
          automated check finds every figure and name in its sources or in
          Mizaan&rsquo;s stored market data; otherwise it is held for an editor. Where
          sources disagree, the piece says so. Market-reaction figures beside it come
          from stored data, not from the AI.
        </li>
        <li>
          Shortens <strong>headlines</strong> longer than 12 words, from that headline
          and its summary only. A shortened headline is shown only if a check finds
          every name, number and outcome in the source; otherwise the source headline is
          trimmed. Each report&rsquo;s own headline stays listed on the story page.
        </li>
        <li>
          The model is <strong>gpt-oss-120b</strong> (OpenAI&rsquo;s open-weight model),
          run on <strong>Groq</strong>. If it is unavailable, the job falls back to
          gpt-oss-20b or Meta&rsquo;s Llama 3.3 70B or 3.1 8B. The model used is
          recorded with each summary. Summaries are written in scheduled jobs, never
          while you load a page.
        </li>
      </ul>

      <h2>What AI does not do</h2>
      <ul>
        <li>
          It does <strong>not</strong> rank or cluster the news. Rankings and clustering
          are computed deterministically: a fixed formula, and a small text-similarity
          function computed on our own servers — no generative model.
        </li>
        <li>
          It does <strong>not</strong> compute any market figure. Prices, changes and
          the &ldquo;how it moved&rdquo; recaps are calculated from the underlying data.
        </li>
        <li>
          It does <strong>not</strong> copy source text. Summaries are original; we
          never store or republish third-party article bodies.
        </li>
        <li>
          It does <strong>not</strong> give financial advice.
        </li>
      </ul>

      <p>
        How every AI-written figure and name is checked before publication is set out in
        the <Link href="/ai-methodology">AI methodology</Link>.
      </p>

      <h2>Accuracy and verification</h2>
      <p>
        AI-written summaries can contain errors. Each one carries the facts&rsquo; cited
        sources so you can verify it, and we ask that you do. Report anything wrong via{" "}
        <Link href="/corrections">corrections</Link>. For how the rest of the pipeline
        works, see the <Link href="/editorial-policy">editorial policy</Link> and{" "}
        <Link href="/methodology">methodology</Link>.
      </p>
    </Prose>
  );
}
