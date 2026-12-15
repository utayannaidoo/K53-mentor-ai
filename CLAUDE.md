# K53 Mentor AI

AI-powered South African K53 learner's & driver's licence prep SaaS. Next.js 15 (App Router) · React 19 · TypeScript · Tailwind · Supabase (SSR auth + RLS) · **Paystack** billing (not Stripe) · AI provider cascade **DeepSeek → Anthropic → OpenAI → rule-based local fallback** (not OpenAI-first) · Vercel + Upstash Redis.

## Commands
```bash
npm run dev        # dev server (use .claude/launch.json for previews)
npm run typecheck  # tsc --noEmit
npm run test       # vitest run
npm run build      # next build
npm run test:a11y  # axe over the prerendered pages (run after build)
node scripts/content-stats.mjs  # per-category question/flashcard counts
npm run tutor:eval -- --compare # grounding eval before any provider/model change
```
CI (`.github/workflows/ci.yml`) runs typecheck + **lint** + test + build on Node 22.
Run `npm run lint` locally too — it carries `react-hooks/rules-of-hooks`, which
typecheck cannot catch and which a hook added below an early return will trip.

## Skills — use them
- `k53-content-sprint` — adding questions/flashcards/scenarios (fact-file pipeline + gates)
- `glass-design-system` — ANY UI/styling/motion work
- `k53-verify` — definition of done before shipping
- `paystack-billing` — anything touching payments/tiers/AI caps

## Architecture rules
1. **Two modes, both must always work**: zero-config demo mode (localStorage via `src/hooks/use-study-store.tsx` + `src/lib/store/local-store.ts`, rule-based tutor) and production mode (Supabase persistence, real AI). Integrations activate independently via env — never assume a key exists.
2. **Server is the source of truth for money.** Tier resolves from `subscriptions` server-side (`src/lib/billing/entitlements.server.ts`, fails closed to free); the Paystack webhook is the only paid-tier writer; client gates are UX only. One plan covers **every** licence code — the vehicle is a study preference, never a purchase (`subscriptions.track` is retired, 0018). The learner's code lives in `profiles.vehicle_code`, is set at onboarding, changeable in account settings, and is never rewritten by a payment; every content gate resolves it through `studyCodeOf()` (`src/lib/billing/plans.ts`), which never returns undefined.
   **What a plan buys is the AI and no ads — nothing else.** Free is ad-supported (`showsAds()` in `plans.ts`, `AdSlot` in the app, `PublicAdSlot` on public pages with no study store, AdSense via `NEXT_PUBLIC_ADSENSE_*`; `tests/ads.test.ts` guards the placements) with every question, flashcard, scenario, mock and yard-test module unmetered; there is no trial clock. Free has 0 tutor and 0 vision allowance and gets local coach templates. Paid plans never load the ad script. Don't add a non-AI gate without a product decision.
3. **Client state is the source of truth for study progress** (MVP decision): `use-study-store.tsx` persists to localStorage; Supabase mirrors the same shapes and hydrates via `src/lib/store/account-hydrate.ts`.
4. **Content pipeline**: all questions/flashcards live in `src/lib/content/` as typed pack files aggregated into `QUESTIONS`/`FLASHCARDS`. Every fact must trace to `docs/content/facts/*.md` with a source. `tests/content-coverage.test.ts` is a ratchet — bump minimums up, never down.
5. **RLS on every user table**; credit/referral mutations only via security-definer RPCs; service-role key only in `src/lib/supabase/admin.ts` (server-only).
6. AI routes enforce auth + entitlement + rate limits server-side (`src/lib/ai/rate-limit.ts`, Upstash). Vision is paid-only. **DeepSeek is text-only** — every image path calls `chooseProvider("image")`, which skips it; never route a photo through the plain text cascade.
7. **Store apps** (`mobile/`, Capacitor, Node 24) load the live site and append `K53MentorApp/<n> (android|ios)` to the user agent. Paystack, AdSense and Google OAuth must never run inside them (store billing rules, AdSense policy, Google's WebView block): gate through `src/lib/native/shell.ts` — server routes that open Paystack call `refuseInStoreApp(req)`; client code renders with `useNativeShell()` and uses `currentNativeShell()` in effects (the hook says "browser" during hydration). **No plan prices or buy links in the app either** (stores forbid steering to another payment method): pages that exist to sell the plan are redirected in `src/middleware.ts` before any auth work (`storeAppRedirectPath`: `/` → `/dashboard`, `/pricing` → `/account/billing`; add a route there if you build another such page). Incidental price or buy text on a page the app does show (an R amount, a link to `/pricing`, a `?plan=`/`?buy=` link, school plan prices) gets `className="web-only"`: the root layout's pre-paint script sets `<html data-native-shell>` from the user agent and globals.css hides `.web-only` before first paint, so static pages stay static and browsers see no change. Don't use `useNativeShell()` to hide prices on static pages — it only hides them after hydration. `tests/native-shell-marketing.test.ts` guards both and lists every file that links to `/pricing`. Plan and phases: `docs/mobile/plan.md`.

## Key docs
- `docs/content/expansion-roadmap.md` — content sprint log, targets, sources
- `docs/ops/production-hardening-spec.md` — S1–S8 security invariants
- `docs/growth/` — engagement research + slice specs
- `docs/mobile/plan.md` — Android/iOS apps: decisions, phases, store-policy risks
- `docs/mobile/store-listing.md` — Play listing copy, Data safety answers (cited to code), store-policy gaps
- `DESIGN_DIRECTION.md` / `SESSION_LOG.md` — design system history & spec

## Conventions
- No `console.log` in `src/`. No new deps unless unavoidable. Every AI feature degrades gracefully (demo mode / provider outage never shows a raw error). Vehicle-code content (A/10/14) is gated per track. Migrations are append-only (`supabase/migrations/`).
