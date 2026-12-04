# Mizaan design system (as built)

v3 Phase 6. This page records the tokens and classes that exist **today** in
`app/globals.css` and `app/fonts.ts`. It adds nothing: new UI must be built from
what is listed here (CLAUDE.md, "Rules for every task"). A new colour, font or
spacing value needs the owner's approval.

> **Note for the owner.** The theme paragraph at the top of `CLAUDE.md`
> describes a warm charcoal canvas with a caramel accent (`#c0875a` / `#8a5a30`).
> None of those values is in the code. The shipped palette is the one below:
> a warm paper light theme and a blue-black dark theme, with a **lapis** brand
> colour and a **saffron** colour for our own computed content. Please confirm
> which is intended; this page follows the code.

## Principles (§12)

- Chrome is monochrome; **colour belongs to data**.
- Gain and loss colour (`--up` / `--down`) is used **only** for price direction,
  and always with a glyph and a sign (▲ +0.56%). Draw a move with
  `ChangePill`, never by hand.
- Saffron (`--signal`) marks **our own computed content**: the ◆ glyph, rank
  and importance scores, source counts.
- Lapis (`--brand`) is for links, focus rings and primary actions.
- Hairline rules and surface steps separate content; shadows stay faint.

## Themes

The theme is chosen by the `data-theme` attribute on `<html>` (`light` /
`dark`, from a cookie) and otherwise follows `prefers-color-scheme`. A
colour-blind mode (`data-cb="1"`) swaps gain and loss to blue and orange.

## Colour tokens

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#f6f1e9` | `#0a0d12` | Page canvas |
| `--surface` | `#fffdf8` | `#11151c` | Cards, panels |
| `--surface-2` | `#efe8dc` | `#171c25` | Raised or hover surface |
| `--hairline` | `#e3dacb` | `#222935` | Rules, card borders |
| `--hairline-strong` | `#cfc3b0` | `#2e3746` | Stronger rules, control borders |
| `--ink` | `#12151a` | `#eceef1` | Primary text |
| `--ink-2` | `#3e434b` | `#b4bac4` | Secondary text |
| `--ink-3` | `#63686f` | `#868d98` | Meta text (timestamps, sources); AA on every light background (changed from `#6b7079`, 2026-12-04) |
| `--ink-4` | `#9a9ea5` | `#5d6470` | Decorative or disabled only, never meaningful text |
| `--brand` | `#1b3a6b` | `#7fa6ff` | Links, focus, primary actions |
| `--brand-soft` | `#e6ecf5` | `#16213a` | Brand tint backgrounds |
| `--on-brand` | `#ffffff` | `#0a0d12` | Text on `--brand` |
| `--signal` | `#b5781c` | `#e8a93b` | ◆ glyph, large or bold scores |
| `--signal-strong` | `#8a5912` | `#e8a93b` | Small computed text and badges (AA) |
| `--up` / `--up-soft` | `#0b7a4b` / `#e3f2ea` | `#2fc48a` / `#0f2a20` | Price up |
| `--down` / `--down-soft` | `#c0332a` / `#f8e5e2` | `#ff6a5c` / `#33161a` | Price down |
| `--flat` | `#6b7079` | `#868d98` | Unchanged |

**Aliases** (older names, kept so existing components work): `--canvas`
(= `--bg`), `--raised` / `--raised-2` (surfaces), `--line` / `--line-strong`
(hairlines), `--text-hi` / `--text-mid` / `--text-low` (ink 1–3), `--gain` /
`--loss` (up / down), `--iris` / `--iris-strong` / `--on-iris` (brand),
`--accent-soft`, `--accent-line`.

**Tailwind utilities.** `@theme inline` maps every token to a utility:
`bg-bg`, `bg-surface`, `text-ink`, `text-ink-3`, `border-hairline`,
`text-brand`, `text-signal-strong`, `text-up`, `bg-down-soft`, and so on.

**Decorative only** (never on data): `--aurora-1..3`, `--node-line`,
`--card-top`, `--glow`.

## Type

| Family | Token | Font | Use |
|---|---|---|---|
| Sans | `--font-sans` | Inter | UI, body, story headlines (`font-sans font-bold`) |
| Serif | `--font-serif`, `--font-display` | Newsreader | Section titles, recap prose (`.font-editorial`, `.t-h1`…) |
| Mono | `--font-mono` | JetBrains Mono | All figures (`.tnum`) |
| Arabic | `--font-arabic` | IBM Plex Sans Arabic | `:lang(ar)` text only |

| Size token | Value | Class |
|---|---|---|
| `--fs-display` | 40 → 56 px (fluid) | `.t-display` |
| `--fs-h1` | 30 → 40 px | `.t-h1` |
| `--fs-h2` | 22 → 28 px | `.t-h2` |
| `--fs-h3` | 18 → 20 px | `.t-h3` |
| `--fs-body` | 17 px | `.t-body` (article body) |
| `--fs-ui` | 15 px | default `body` |
| `--fs-small` | 13 px | `.t-small` |
| `--fs-micro` | 11 px | `.t-micro` (uppercase labels) |

Line heights: `--lh-tight` 1.15, `--lh-ui` 1.5, `--lh-body` 1.6. A modular
scale `--step-0` … `--step-7` (12 → 44 px) is also defined.

Figures always use `.tnum` (mono, tabular numbers) or `.tnum-sans`.

## Shape, depth and layout

- Radius: `--r-1` 2px, `--r-2` / `--r-sm` 4px, `--r-3` / `--r-card` 8px.
  Buttons and chips are pill-shaped (999px).
- Shadow: `--shadow-sm`, `--shadow-md`, `--shadow-lg`, kept faint.
- Layout: `--maxw` 1320px page width, `--measure` 68ch reading width,
  `--gutter` 24px.

## Components and classes

- **Buttons:** `.btn` plus `.btn-primary` (brand fill) or `.btn-ghost`
  (outlined). Minimum touch height 36px.
- **Accent surfaces:** `.accent-panel` (tinted panel with grain), `.accent-chip`
  (pill tag), `.grain` (film grain overlay; decorative).
- **Display type:** `.display`, `.display-caps`.
- **Data components:** `ChangePill` (a % move: glyph, sign and colour from one
  number; with `uxV3` it also reads aloud as "up 0.56 percent"), `PriceStamp`
  (source, time and delay of every price), `CoverArt` (deterministic SVG
  cover with a muted section tint).

## Density (homeV3)

`:root[data-density="compact"]` (the footer's "Compact view" switch, cookie
`mi_density`) sets the root font size to 87.5%, so rem-based type and spacing
tighten together, and hides the large 16:9 story covers (`.card-cover`). Fixed
pixel sizes (figures, labels) are unchanged. Comfortable is the default.

## Accessibility rules

- Text contrast meets WCAG AA; `--ink-4` is never used for meaningful text.
- Colour never carries meaning alone (glyph and sign on every move;
  colour-blind mode available).
- Motion respects `prefers-reduced-motion` (aurora and transitions are off).
- Focus rings use `--brand`.
