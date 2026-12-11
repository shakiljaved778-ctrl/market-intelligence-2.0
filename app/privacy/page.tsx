import { Prose } from "@/components/layout/Prose";
import { flag } from "@/lib/flags";

export const metadata = {
  title: "Privacy",
  description: "What Mizaan stores and why. The site runs without accounts in V1.",
};

export default function PrivacyPage() {
  return (
    <Prose eyebrow="what we keep" title="Privacy" updated="20 November 2026">
      <p>
        Mizaan runs <strong>without user accounts</strong> in this version. We
        don&rsquo;t ask for your name, email or payment details, and we don&rsquo;t
        build a profile of you.
      </p>
      <h2>Cookies</h2>
      <p>
        We store two small preference cookies on your device: your display currency (USD
        or QAR) and your theme (dark or light). They exist only so the server can render
        the page the way you left it, they contain no personal data, and they never
        leave your browser except to tell our server which preference to honour.
      </p>
      {flag("m2Analytics") ? (
        <>
          <h2>Usage counts (only if you agree)</h2>
          <p>
            If you choose &ldquo;Allow counts&rdquo;, your browser tells Mizaan&rsquo;s
            own server when a page or feature is used (for example a page view or a
            chart range). The server keeps only daily totals per event: no address, no
            identifier and no profile. Your answer is kept in one more preference
            cookie; choose &ldquo;No thanks&rdquo; and nothing is sent.
          </p>
        </>
      ) : null}
      <h2>What we don&rsquo;t do</h2>
      <ul>
        <li>No advertising trackers or third-party analytics beacons.</li>
        <li>No selling or sharing of personal data — we don&rsquo;t collect it.</li>
        <li>
          No article-body storage; we keep only headlines, deks, timestamps and links.
        </li>
      </ul>
      <h2>Third parties</h2>
      <p>
        Market and macro data is fetched server-side from data providers on our
        schedule, not from your browser, so those providers don&rsquo;t see you.
        Outbound links take you to publishers whose own privacy practices apply once you
        leave Mizaan.
      </p>
      <p>
        Videos come from official institutions&rsquo; YouTube channels. YouTube&rsquo;s
        player loads only when you press play; from then on YouTube&rsquo;s own privacy
        policy and cookies apply to that player.
      </p>
    </Prose>
  );
}
