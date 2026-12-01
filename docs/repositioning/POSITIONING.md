# Mizaan positioning: Global Repositioning (Nov 2026)

Owner brief: "Master prompt — Mizaan (mizaan.tech) repositioning & enhancement",
30 November 2026. Phase 0 audit approved the same day
(`docs/repositioning/00-audit.md`).

## Positioning

Mizaan is a **global source of finance and investment news and market
intelligence, with a Gulf edge**. It sits in the same category as the large
financial news and data sites. Those are category benchmarks only: we never copy
their design, wording, logos or layouts, never name them in public copy, and
never imply any affiliation.

**The edge.** Mizaan turns news and market data into context:
- what happened;
- why it matters;
- who is affected;
- how markets reacted;
- what to watch next.

It also links global events back to their impact on the Gulf.

**What stays true about how it works:**
- The ranking and clustering of stories is computed deterministically from
  coverage and market data. No model is involved.
- AI writes the labelled story summaries, the Mizaan Original and (from Phase 4)
  the analysis pieces, all from cited sources.
- Copy must keep that distinction. Never describe the rankings as AI.

## Audience

- **Core (power users):** finance professionals — bankers, wealth managers,
  analysts, investors, CFOs. They need depth, sources and exact figures with
  their time and provenance.
- **Wider:** a global audience following markets and the economy. They need
  pages that scan quickly, plain-language context and a clear "why it matters".

Every page should work for both: scannable at the top, deep underneath.

## Content mix

| Bucket | Target share |
| --- | --- |
| Global (US, Europe, Asia, global macro, global companies, central banks) | 50% |
| Qatar | 20% |
| UAE | 10% |
| Saudi Arabia | 10% |
| Rest of Middle East (Kuwait, Oman, Bahrain, Egypt, Jordan, wider MENA) | 10% |

- The mix is enforced by a selection layer from Phase 3. The percentages live in
  a config file.
- When a bucket is short of fresh, quality stories, the slot is backfilled from
  the next-closest bucket and the gap is logged. It is never padded with stale
  or low-quality items.
- The Qatar editorial exclusions stay in force, which limits Qatar supply:
  - no Qatar Central Bank news;
  - nothing on Qatar politics, government or diplomacy.

## Brand voice

- Authoritative, neutral, precise, fast.
- Numbers first, context second. Opinion is labelled as opinion.
- No hype, no clickbait, no exclamation marks, no emojis in news.
- Plain words over jargon. Where a finance term is needed, it is explained once
  for the wider reader.
- Informational only. No buy, sell or hold language, and no personal advice.

## Editorial standards

- **Never fabricate:** no invented data, quotes, people, deals, sources or
  numbers.
- **Every figure is traceable:**
  - a price carries its source, time and delay;
  - a number in AI copy must appear in the cited sources or the data feed, or
    it is removed.
- **AI content is always labelled.** It carries the not-advice and
  verify-against-sources notice.
- **Sources are linked.** We quote no more than 25 words from any single
  article, and never store a third-party article's text.
- **Sources disagreeing is stated**, not silently resolved.
- **Corrections** are published at `/corrections`, and every story has a
  "Report an error" link.

## Guardrails for this repositioning

1. Existing articles, pages and section content are not edited, unpublished or
   deleted. Only their presentation, tagging and surfacing change.
2. Data sources, API integrations, keys, environment variables, rate limits,
   fetch logic, content-generation prompts, pipelines, schedules and rules are
   frozen. New behaviour is built as additive layers that consume existing
   outputs.
3. Database changes are additive only: new tables or columns. Nothing is
   dropped, renamed or retyped, and no migration is destructive.
4. Every existing URL keeps resolving.
5. All the older rules on data, content generation and APIs in `CLAUDE.md`
   stay in force. This repositioning supersedes only the rules on positioning,
   brand voice, audience and homepage priorities. Any other conflict goes to
   the owner.
6. Work happens on `feat/global-repositioning`. Nothing is merged to `main` or
   deployed without the owner's approval.

## Decisions recorded from the Phase 0 audit

These are the audit's recommendations, adopted when the owner approved the
audit on 30 November 2026.

- **Geo-tagging** is deterministic (keyword rules), extending the existing
  region tagger. No AI classifier.
- **Story impact** is shown as High / Medium / Low, from the existing importance
  score and the actual market move. There is no Bullish / Bearish tag, because
  it reads close to buy/sell language.
- **New AI analysis** uses Groq, in scheduled jobs, cached, under the existing
  LLM rule.
- **Key takeaways for older stories** come only from stories that already have
  an AI brief. Nothing is regenerated.
- **"Ask Mizaan"** is deferred until a design and cost are proposed.

## Tagline

Five options are listed in `content/brand.ts` (`TAGLINE_OPTIONS`) and shown at
`/brand-preview`. Until the owner picks one, `ACTIVE_TAGLINE` is `null` and no
tagline is shown on the site. The options avoid saying the rankings are AI.
