# Sharia-compliant finance — what a qualified adviser needs to review

Front page enhancement, Phase 5 (`m3Sharia`), 18 December 2026. Nothing below
is shown to readers until the owner and a qualified Sharia adviser have
approved it, except the fund facts already taken from the issuers' own pages.

**Owner default (18 Dec 2026):** no adviser is available yet. Until one is,
the block runs with the label and permanent line below as written, the lens
notes hidden, no fees, and company screening off.

## 1. The permanent line (shown with the block)

> Information only. Not a fatwa, a certification or investment advice.

Please confirm the wording.

## 2. The label on every fund

> Described as Sharia-compliant by its issuer

Mizaan gives no verdict of its own. Please confirm this label is enough, and
whether each row should also name the fund's Sharia supervisory board (not
shown yet: see 3).

## 3. Fund facts (`content/sharia-funds.ts`)

Read on each issuer's page on 18 Dec 2026 (GitHub Actions run 50315078150):

| Fund | Index (issuer's words) | Standard (issuer's words) |
|---|---|---|
| SPUS | S&P 500 Sharia Industry Exclusions Index | prohibited industries out; debt / market value under 30% |
| SPWO | S&P developed ex-US & EM 50/50 Shariah index (SPDUESUT) | follows AAOIFI guidelines |
| SPSK | Dow Jones Sukuk Total Return Index (ex-Reinvestment) | aligns with AAOIFI guidelines |
| SPRE | S&P Global All Equity REIT Shariah Capped Index | screens activity, debt, income, cash |
| SPTE | S&P Global 1200 Shariah IT (Sector) Capped Index | AAOIFI principles |
| MNZL | custom index on the Russell IdealRatings 1000 Islamic Index | meets AAOIFI standards |

To add before they are shown: each fund's **fee** and its **Sharia supervisory
board or certifier**, from the issuer's page or prospectus, with the date
checked. **HLAL and UMMA** (Wahed) are held back: the issuer's site blocked the
probe; their facts need a manual check.

## 4. The Sharia lens (`content/sharia-lens.ts`, all `published: false`)

Four short notes, written by hand, never by AI:

1. **Sukuk and conventional bonds** — a bond is a loan paying interest; a
   sukuk gives a share in an asset, lease or venture, and returns come from
   its income or profit.
2. **Deposits at an Islamic bank** — no fixed interest; savings are commonly
   run as mudaraba (profit-sharing) or wakala (agency).
3. **Takaful and conventional insurance** — participants contribute to a
   shared fund that pays claims; an operator manages it for a fee.
4. **How a Sharia-compliant equity fund chooses shares** — leaves out
   prohibited businesses and companies above set debt or interest limits, and
   follows its own Sharia supervisory board.

For each note: approve, edit or drop; then set `published: true` with
`approvedBy` and `approvedOn`.

## 5. Company screening (stays off)

`content/shariah-standard.ts` stays `published: false`; no company is marked
compliant or not. Before it can be switched on, the adviser needs to decide on
the method in `docs/mizaan2/SHARIA-SCREEN-METHOD.md`:

- the denominator for the ratios (market value, or total assets);
- the thresholds (debt, interest-bearing cash and securities, non-permissible
  income) and the standard they follow (e.g. AAOIFI Standard 21);
- the list of excluded business activities and how mixed businesses are
  treated;
- how often screens are refreshed, and what happens when data is missing
  (today: "Not screened", never a pass);
- whether to show dividend purification figures, and how they are computed;
- the wording of any result shown to readers.

## 6. News

The block lists Islamic finance stories from the existing feeds, tagged by
deterministic keywords (`lib/news/sharia.ts`). The Qatar Central Bank
exclusion applies, including its sukuk. Candidate official sources (AAOIFI's
feed, the Islamic Development Bank's feeds) are in
`content/source-candidates.yaml` and are not ingested until the owner approves
them.
