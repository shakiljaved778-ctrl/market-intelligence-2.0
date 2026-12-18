# Sharia screen — method DRAFT (for the owner's approval)

Status: **draft, not published, not built.** Master prompt §8.6 asks for an
AAOIFI-style financial-ratio screen with its method published on `/methodology`
before launch. This document is that method, written for review. Nothing here
is shown to readers until the owner approves it, and the owner should have it
reviewed by a qualified Sharia adviser before launch.

## What the screen would say — and not say

- It reports whether a company **passes or fails a set of published financial
  ratio tests**, with the figures and the filing they come from.
- It is **not a fatwa**, not a certification and not a recommendation to buy,
  sell or hold. Each result carries that statement and a "verify with your own
  Sharia adviser" note.
- A company with any figure missing is shown as **"Not screened"**, never as a
  pass.

## Proposed tests (AAOIFI Shari'ah Standard No. 21, financial papers)

| # | Test | Threshold (to confirm with the adviser) | Figures used |
|---|---|---|---|
| 1 | Business activity | Core business is not impermissible (conventional banking and insurance, alcohol, tobacco, pork, gambling, adult entertainment) | Sector and industry from `content/instruments.ts`; edge cases listed for manual review |
| 2 | Interest-bearing debt ÷ market value | below 30% | Short- plus long-term debt from SEC filings; market value from the stored quote |
| 3 | Interest-bearing cash and securities ÷ market value | below 30% | Cash and cash equivalents plus short-term investments from SEC filings |
| 4 | Impermissible income ÷ total revenue | below 5% | Interest and investment income from SEC filings, over revenue |

Other index providers add a receivables ratio (accounts receivable ÷ market
value or total assets, with different limits). It is **not** in the proposal;
the owner can add it.

## Decisions for the owner

1. **Market value or total assets** as the denominator in tests 2–3 (AAOIFI uses
   market value; some indices use total assets, which moves less with the share
   price).
2. **Point-in-time or averaged market value** (for example a 12- or 24-month
   average) — averaging stops a company flipping between pass and fail on price
   moves alone.
3. **Which industries are excluded** in test 1, and how mixed businesses
   (for example a retailer that sells alcohol) are treated.
4. **Purification**: whether to show the share of income to be purified for a
   passing company (impermissible income ÷ revenue).
5. **Coverage**: US-listed companies filing under US GAAP first (the SEC data
   now stored, WS5 part 1). Gulf-listed companies need their filings from a
   licensed source or the exchanges.

## Data and limits

- Figures come from each company's latest annual SEC filing (XBRL company facts,
  already fetched nightly behind `NEXT_PUBLIC_FLAG_M2_WS5`). Concepts used:
  `LongTermDebt`, `LongTermDebtNoncurrent`, `DebtCurrent`,
  `CashAndCashEquivalentsAtCarryingValue`, `ShortTermInvestments`,
  `InvestmentIncomeInterest` (or `InterestAndOtherIncome`), revenue as in WS5.
  Where a company reports under different tags, the figure is "not available",
  never estimated.
- The screen is recomputed when a new filing or price is stored; each result
  shows the filing date and the price's time.
- The calculation is deterministic code with unit tests; no model is involved.

## Wording for `/methodology` (once approved)

> Mizaan's Sharia screen applies published financial-ratio tests modelled on
> AAOIFI Shari'ah Standard No. 21 to figures from each company's own filings.
> A pass means the company met every test on the stated date; it is not a
> fatwa or a certification, and it is not investment advice. Consult a
> qualified Sharia adviser before acting.
