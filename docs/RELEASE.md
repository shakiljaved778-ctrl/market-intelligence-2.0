# Releasing and switching on v3 features

The v3 work (Phases 1–7) is merged with every feature **off**. Each feature is
switched on by a setting (an environment variable). This page says how to turn
each one on safely, how to check it, and how to turn it off again.

Master prompt §13: *feature branch → Vercel preview → owner approval →
production with the flag OFF → enable the flag → 24 h monitor → close the phase.*

## How a setting works

- Every v3 setting is named `NEXT_PUBLIC_FLAG_…` and is **on only when set to
  `1`**. Empty or missing means off.
- These settings are read **when the site is built**. After changing one in
  Vercel (Project → Settings → Environment Variables → Production), you must
  **redeploy** (Deployments → latest → ⋯ → Redeploy) for it to take effect.
- To turn a feature off, delete the variable (or set it empty) and redeploy.
  No data is lost: the features add to the site and never change stored data.

## Recommended order (one a day)

Switch on one setting, redeploy, run the checks below, and wait 24 hours before
the next. Later settings build on earlier ones where noted.

| # | Setting | What readers get | Notes |
|---|---|---|---|
| 1 | `NEXT_PUBLIC_FLAG_TRUST_V3` | Market-state labels, importance explained on cards, bylines and AI labels, calendars from stored data | Phase 1 |
| 2 | `NEXT_PUBLIC_FLAG_DATA_V3` | Data hub, GCC / FX / commodities / rates / crypto pages, economy and calendar pages | Phase 2 |
| 3 | `NEXT_PUBLIC_FLAG_CONTENT_V3` | Sharper story topics, entity pages, live coverage pages | Phase 3 |
| 4 | `NEXT_PUBLIC_FLAG_ANALYSIS_V3` | Analysis panel on stories, briefings in Mizaan Edge | Phase 4 |
| 5 | `NEXT_PUBLIC_FLAG_VIDEO_V3` | Video hub rails, homepage Watch rail, official videos on stories | Phase 5 |
| 6 | `NEXT_PUBLIC_FLAG_UX_V3` | Spoken price moves, WhatsApp/X/LinkedIn share links, watchlist, data pages in search | Phase 6A |
| 7 | `NEXT_PUBLIC_FLAG_LAYOUT_V3` | Phone tab bar with Watchlist/Video, My Mizaan, saved stories, menus, breadcrumbs | Phase 6B1 — **needs #6 on** |
| 8 | `NEXT_PUBLIC_FLAG_HOME_V3` | Markets bar dots + watchlist, index-board sparklines, region switcher, Compact view | Phase 6B2 |
| 9 | `NEXT_PUBLIC_FLAG_SEO_V3` | "How this was made", fuller methodology, hreflang, share images with a key number; page title and description always in `<head>` | Phase 7A |
| 10 | `NEXT_PUBLIC_FLAG_DIST_V3` | Morning email markets table, corrections from `/admin/corrections`, IndexNow | Phase 7B — see below |

### Extra steps for #10 (distribution)

- **Corrections:** `/admin/corrections?key=<ADMIN_TOKEN>` (the same key as the
  analysis review queue).
- **IndexNow** (optional): create a key of 32 letters and digits, then set
  `INDEXNOW_KEY` in Vercel **and** as a GitHub Actions secret, and set the
  GitHub Actions *variable* `NEXT_PUBLIC_FLAG_DIST_V3` to `1` (the news
  pipeline runs on GitHub, not Vercel). Check `https://www.mizaan.tech/<key>.txt`
  shows the key.

## Checks after each switch-on

1. The site loads: homepage, a story, `/quote/AAPL`, `/markets`.
2. `https://www.mizaan.tech/api/health` reports `ok`. `degraded` means data is
   running late (look at the latest `pipeline` run); `down` means switch the
   setting off again.
3. The feature appears as described above, on a phone and on a computer.
4. In GitHub → Actions, the next `pipeline` and `CI` runs are green.
5. Watch for 24 hours; the scheduled CI-failure check reports anything new.

If anything is wrong: remove the setting, redeploy, and report what you saw.

## What the automated checks cover (on every pull request)

- **verify:** formatting, lint, types, the sample-data guard, unit tests
  (including the classifier accuracy check, which fails below 95%), and a
  production build with no keys.
- **e2e-smoke:** the critical paths in a browser with today's production
  settings (sample data).
- **e2e-v3:** home, story, quote page, video hub, search and watchlist with
  **every v3 setting on**, at phone and desktop size, light and dark; then
  Lighthouse on four pages. The check fails if layout shift goes above 0.05,
  accessibility or best practices fall below 90, or the homepage's JavaScript
  exceeds 170 KiB (other pages 200 KiB). Performance and SEO scores are
  reported but do not fail the check (they vary between runs).
- **visual** (run by hand, Actions → visual): screenshot comparison of the key
  pages. Run `baseline` once to capture, review the images, and commit them;
  then `compare` after changes. The owner approves every new baseline.
