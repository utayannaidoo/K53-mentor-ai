# Site and AdSense review, 26 December 2026

Based on commit 1f9ca1c (`main`). Traffic, revenue and account details are left
out because this repository is public.

## Why AdSense refuses the site

Google's reason each time was "Low-value content". It names no pages, so what
follows is our reading of the site, not something Google said.

| Found on the public pages | State |
|---|---|
| 23 sign entries still showed extracted caption text, slips included | Rewritten |
| The blue "50" disc was published as a maximum speed limit. It is a minimum speed, and the library had no real speed-limit sign | Fixed |
| The three robot pictures were identical, with every lamp lit | Fixed |
| The road-markings guide described a yield line as triangles | Fixed |
| None of the 23 guides had a picture, including the ones about signs | Six fixed |
| Three guides were thin, repeated two stronger ones, and made claims with no source (a "marks sheet", a 40% pass rate) | Merged and redirected |
| `k53-road-signs-explained` had under 500 words of its own | Now about 1,180, with a FAQ and an official source |
| `/pricing` and the welcome email promoted the retired diagnostic | Fixed |

The ad slots were not a cause. `NEXT_PUBLIC_ADSENSE_SLOT_APP` is unset on the live
site, so no slot has been rendering there. Once it is set, an unanswered ad request
would have left empty "Advertisement" boxes on the public pages, and that is fixed
ahead of time.

The 151 near-identical sign pages, probably the largest cause, were already merged
into three family pages in November. Google has to recrawl the old addresses before
a review can take that into account.

## Changes

- **Signs**: meanings in `src/lib/content/signs.ts`, sources in
  `docs/content/facts/signs.md`. `scripts/derive_sign_images.py` makes the
  speed-limit disc and the robot pictures from the extracted ones. Run it after
  `scripts/extract_signs.py`.
- **Generated sign questions**: wrong answers now come only from signs with a
  written meaning, and the paired no-turn signs are never offered against each other.
- **Starter pack**: `scripts/gen-content-meta.mjs` keeps the current items when the
  bank changes. Adding one question used to replace most of the pack, and with it
  the text of the public `/k53-questions` pages.
- **Ad slots**: `AdUnit` shows its label and frame only once Google marks the slot
  filled. Checked in Chromium with the ad script blocked, returning no ad, and
  returning an ad.
- **Merged guides**: `k53-mock-test` is now a section of the pass-mark guide, and
  `failed-learners-test` and `book-your-learners-licence` are part of
  `how-the-k53-learners-test-works`. Redirects are in `next.config.mjs`. AdSense takes a
  whole domain rather than chosen pages, so a weak page has to go, not just be hidden.
- **Guides**: `SignFigures` and `ControlsFigure` in `src/components/guides/`. Guide
  quizzes now shuffle their options, because the right answer was always first or
  second.

## Before asking Google for another review

1. Merge and deploy this branch.
2. In Search Console, wait until most old `/road-signs/<sign>` addresses are listed
   as "Page with redirect". Mid-January 2027 is the earliest sensible date.
3. Add first-hand material that only the owner has: photos from a testing centre or
   lesson, what the booking counter asked for, mistakes seen on the day. More
   generated text will not help.
4. Put it first in `how-the-k53-learners-test-works` (booking and test day) and
   `motorcycle-learners-licence`, now the thinnest guide at about 580 words of its own.
5. Request one review. Asking again with nothing changed will probably get the same answer.

## After approval

The live site cannot show an ad yet, approved or not. Create a responsive display
unit in AdSense, set its numeric id as `NEXT_PUBLIC_ADSENSE_SLOT_APP` for Production
in Vercel, and redeploy, because the value is built into the page scripts.

## Follow-ups, not done here

- 15 in-app sign questions still use an extracted caption as the right answer
  (`regulatory-013-02` to `013-05`, `019-04`, `020-03`, `020-04`, `021-02`, `021-03`,
  `warning-030-04`, `040-02`, `040-03`, `040-05`, `040-06`, `information-043-02`).
- In-app alt text calls the yellow temporary command discs "round and blue"
  (`src/lib/content/sign-traits.ts`).
- `public/diagrams/car-controls.png` is not our own artwork. The app should use the
  drawing in `src/components/study/cockpit-diagram.tsx`, as the public guide now does.
- The mock exam and `/study/questions` respond slowly on desktop in field data.

## Verification

Typecheck, lint, the full test suite and the production build pass. Axe reports 0
serious or critical issues on 66 prerendered pages. All 44 sitemap pages have one h1,
a unique title and description, the AdSense meta tag and no broken links. The changed
pages were viewed in light, dark and phone layouts.

Live site, before this branch is deployed: `ads.txt` carries the publisher id, all 47
sitemap pages return 200 with the AdSense meta tag and a matching canonical, none is
noindexed, the three old sign addresses sampled redirect permanently, and `www`
redirects to the bare domain.
