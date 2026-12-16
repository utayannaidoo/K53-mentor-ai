# Mobile apps — handoff

Last updated: 14 December 2026 (items 6 and 7 merged in #142 and #143). Read `docs/mobile/plan.md` first for the decisions and why. This doc covers where things stand, what's left in order, and what earlier sessions learned the hard way.

## Where things stand

- **On `main`.** Everything so far (the shell, the web gating, icons, splash and the release pipeline) was merged in [#140](https://github.com/utayannaidoo/K53-mentor-ai/pull/140) as `850fe37`.
- **In production.** That same commit has been live since 10 December, according to GitHub's deployment record for the Production environment. The app loads production, so what a phone shows is this code.
- **CI on `main`.**
  - Web CI is green: [run 48538666987](https://github.com/utayannaidoo/K53-mentor-ai/actions/runs/48538666987).
  - The mobile workflow is green: [run 48538666924](https://github.com/utayannaidoo/K53-mentor-ai/actions/runs/48538666924), with the debug APK and the unsigned R8 release bundle. Artifact `k53-mentor-debug-apk`, kept until 24 December.
- **Verified.**
  - Root typecheck, lint, tests, build and axe all pass.
  - `/account/billing` was checked at 375px in light and dark, both as the app and as a browser.
  - The app's synced config: production origin, `/dashboard`, the `K53MentorApp/1 (android)` tag, `offline.html`, and minimum WebView 100.
- **Not verified yet.**
  - The app has never run on a real phone. That's item 3, in progress, run through the [device test script](#device-test-script).
  - The signed release path needs your keystore.
  - iOS has never been built.

## What's left, in order

### A. Before Play internal testing

1. ✅ **Brand icons and splash.** `mobile/scripts/gen-native-assets.mjs` generates every Android and iOS icon and splash from `scripts/brand-mark.mjs`, which is `public/favicon.svg` redrawn without dependencies. The PWA icons (`scripts/gen-icons.mjs`) use the same renderer. Run it from `mobile/` and commit the PNGs. It covers:
   - Android legacy and round launcher icons, plus adaptive layers: a gradient background, a foreground and an Android 13 monochrome layer.
   - Android 12+ splash: `splash_icon` on `splash_background`. Pre-12 `splash.png` files. Everything has `-night` variants.
   - The iOS 1024 App Icon (RGB, no alpha) and the Splash imageset with a dark appearance.
   - `mobile/store/play-icon-512.png` for the Play listing.

   **For you:**
   - Look at the icon on a real phone during item 3.
   - The iOS assets are unbuilt until phase 4.
   - The mark is the mint-gradient favicon, not the older route-green design. `manifest.ts`'s `theme_color` is still route-green `#2C5F4F`; it tints the browser chrome, not the icon, so it was left alone.
2. ✅ **Signed release build** *(code done; your steps are in [Release signing](#release-signing))*.
   - `mobile/android/app/build.gradle` signs release builds with the upload key when all four `ANDROID_UPLOAD_*` variables are set, and otherwise leaves them unsigned. It also takes `-PversionCode` and `-PversionName`.
   - `.github/workflows/mobile-android-release.yml` builds, signs and verifies the AAB.
   - The push workflow now also builds the unsigned R8 `bundleRelease` on every `mobile/**` change.
   - **Not yet proven:** the *signed* path. It needs your keystore, so its first run is your first release run.
3. **Real-device pass on Android** *(in progress; needs a phone)*. Follow the [device test script](#device-test-script) and record results in its table. A Claude session can run most of it if your computer is attached through Remote Control with `adb` and the phone on USB debugging. Otherwise you run it by hand.
4. **Play Console** *(owner)*. Create the developer account, the app and the internal testing track, then upload the first signed AAB and enrol in Play App Signing.
5. ✅ **Merged to `main`** in [#140](https://github.com/utayannaidoo/K53-mentor-ai/pull/140); web CI is green there. The release workflow's **Run workflow** button is now available.

### B. Before Play production review

6. ✅ **Marketing pages inside the app** *(merged in [#142](https://github.com/utayannaidoo/K53-mentor-ai/pull/142))*. The app now sees no plan prices and no links to buy on the website. Browsers see exactly what they did, and every page stays static (`○`). There are two mechanisms, both in `src/lib/native/shell.ts`:
   - **Middleware redirect** for the pages that exist to sell the plan. `storeAppRedirectPath` sends `/` to `/dashboard` and `/pricing` to `/account/billing`. It runs after the canonical-host and stranded-auth redirects and before `updateSession`, so it costs no auth round-trip. Client-side `<Link>` navigations and prefetches are RSC fetches that pass through middleware too; the router follows the 307. This was verified with Playwright both with the service worker blocked (the 307 is visible) and with it allowed (the SW follows the redirect itself, with the same result).
   - **Pre-paint `web-only` class** for incidental text on pages the app does show. An inline script at the top of the root layout's `<head>` sets `<html data-native-shell="android|ios">`, and globals.css hides `.web-only`. It was chosen over a `useNativeShell()` island because an island only hides after hydration, which can take seconds on a low-end phone. It's applied to: the nav and footer "Pricing", "Driver's licence prep", `/#features`, `/#faq` and `/#how` links; the school plan prices and "See pricing" on `/for-driving-schools`; the "pricing lists the plans" clause on `/about`; `PricingSection` (as a second line behind the redirect); and the `AdUnit` slot, whose server-rendered "Remove ads" link used to show until hydration.
   - **Audited, and left as they are:** the guides, `/k53-questions`, `/road-signs`, `/free-quiz`, `/contact` and `/sources`, which have no prices or plan CTAs. `/terms`, `/refunds` and `/privacy` describe paid plans and Paystack in legal terms, with no amounts and no buy links. `llms.txt` and `sitemap.ts` are web-only. After signup, `/signup?plan=…` leads to `/account/billing?buy=…`, whose auto-checkout was already blocked in the app.
   - **Tests:** `tests/native-shell-marketing.test.ts`. Every guard was mutation-checked.
   - **Follow-ups:**
     - Once deployed, confirm on a Vercel preview that the app user agent on `/pricing` gets a 307 rather than a CDN-cached 200. Next runs middleware ahead of its static cache, and `next start` showed exactly that, but it hasn't been observed on Vercel.
     - An app installed before this change may hold a SW-cached `/` or `/pricing`, served only offline. It ages out with the next SW `VERSION` bump.
     - The footer's "Secure payments" badge still shows in the app. It's a trust line, not a price or a CTA.
7. **Email links open the app** *(code merged in [#143](https://github.com/utayannaidoo/K53-mentor-ai/pull/143); your steps are in [App Links](#app-links))*. Every auth email links to `https://k53mentorai.co.za/auth/callback?token_hash=…`, and on Android that URL now opens the app, which loads it in the WebView so the session lands there.
   - **The site.** `/.well-known/assetlinks.json` (`src/app/.well-known/assetlinks.json/route.ts`, logic in `src/lib/native/app-links.ts`) lists the certificate fingerprints in the Vercel env var `ANDROID_APP_LINK_SHA256`, comma-separated. It validates each one (32 colon-separated hex bytes, uppercased), drops bad entries, and serves `[]` when the variable is unset, so both modes keep working. The middleware matcher skips `/.well-known/`, so verifiers get a plain 200 with no redirect.
   - **The manifest.** One `autoVerify` intent-filter: `https`, host `k53mentorai.co.za`, exact path `/auth/callback`. Nothing wider, so other links to the site still open the browser.
   - **`MainActivity`.** On the launch intent and on `onNewIntent`, it loads the link in the bridge WebView only if the scheme is `https`, the host is the configured one *and* the host the WebView serves, there is no port or user info, and the path is exactly one of `plugins.AppLinks.paths` in `capacitor.config.js`. The URL is rebuilt from those checked parts. It ignores replays: reopening from recents and restoring after process death both re-deliver the launch intent, and a spent one-time link would land on "link expired". No new dependency (no `@capacitor/app`).
   - **`SHELL_VERSION` is now 2** (App Links). Play Billing becomes 3.
   - **Password reset.** `/auth/callback` now sends a verified `type=recovery` token to `/reset-password/update` whatever `next` says. That makes the `token_hash` reset template safe; the template edit is yours. Until then the reset email still opens in the browser.
   - **Debug keystore.** Decision: commit one. `mobile/android/app/debug.keystore` (alias `androiddebugkey`, password `android`) signs debug builds only. Before this, every CI run made a fresh debug key, so `adb install -r` of a newer APK failed with a signature mismatch and testers had to uninstall, losing the signed-in session. The key is public on purpose, so its fingerprint must never be in production's `assetlinks.json`: any sideloaded app with our package name signed with it would verify and receive the one-time tokens. `app-links.ts` drops it even if someone adds it to the env var, and the mobile workflow checks that the debug APK's signer matches that constant. To test App Links on a debug build, approve the domain by hand (see [App Links](#app-links)).
   - **iOS.** Universal Links need the Apple Team ID. `/.well-known/apple-app-site-association` exists but answers 404 until `IOS_APP_LINK_APP_ID` (`TEAMID.za.co.k53mentorai.app`) is set, and the iOS app also needs the Associated Domains entitlement (`applinks:k53mentorai.co.za`). Phase 4.
   - Tests: `tests/app-links.test.ts` (route with the variable set, unset and malformed; the debug key; the Apple placeholder; config, manifest, `MainActivity` and the site agreeing), `tests/auth-callback-recovery.test.ts`, and the `/.well-known/` case in `tests/middleware-matcher.test.ts`. Each guard was mutation-checked. The Java allowlist is pinned by string checks only: there is no Android unit-test runner here, so its behaviour is covered by device check 11.
8. **Store listing** *(written in #146; yours to paste and upload once 8.1–8.4 below are merged and migration 0048 is applied; the `/delete-account` page is live since #144)*. Everything is in [`store-listing.md`](./store-listing.md).
   - **Done.**
     - The listing text: name, short and full description, category, contact and privacy URL. The character counts and every number in the copy are checked by `tests/store-listing.test.ts`.
     - The Data safety answers, each one citing code.
     - The App content answers: ads, app access, IARC, target audience (16–17 and 18+), and the rest.
     - Seven phone screenshots and the feature graphic in `mobile/store/`, rendered from the real app with the store user agent, and their generators: `mobile/scripts/store-screenshots.mjs` and `store-feature-graphic.mjs`.
   - **For you:** work through `store-listing.md` top to bottom in Play Console. Upload `mobile/store/screenshots/01…07` in order, `feature-graphic-1024x500.png` and `play-icon-512.png`.
   - **The gaps that block review** (store-listing.md, "Policy gaps"). Each needs product code, so each is for a separate session. Designs:
     1. **8.1 Web prices in the app** *(merged in #147)*. The app showed "From R{price}/month … Compare plans" and "Unlock with …" on every paywall, and school plan prices with "Choose".
        - **Built.**
          - `Paywall` keeps the title, the description and the benefits. In the app it replaces the button and the price line with one line, `STORE_APP_NOT_FOR_SALE` in `src/lib/native/shell.ts`: "Not included in your account. Plans can't be bought in the app yet." No link, no button. It's chosen with `useNativeShell()`, and the browser's button and price line are also wrapped in `web-only`, so the server markup the app paints before hydration shows neither. A Premium Plus learner at the daily cap gets no line at all (`storeAppNote={null}`): there's nothing left to buy.
          - `SchoolPlanPicker` shows only the current plan's name and "Plans can't be bought in the app yet.", with no prices, no cycle toggle and no "Choose". The browser list is `web-only` too. The school settings page reads the user agent on the server (it's rendered per request), so the app gets "Your plan" with no Paystack copy and no flash.
          - **Found and fixed:** `/api/schools/billing` `update_card` opens Paystack's card page but didn't call `refuseInStoreApp`. It does now, before the demo branch, and "Update card" is hidden in the app. "Stop renewing" stays: it buys nothing.
          - `?buy=` upsells: a new `upgradeHref(plan, shell)` in `shell.ts` gives `/account/billing?buy=…` in a browser and plain `/account/billing` in the app. Locked rows and tiles use it (today sheet, coach plan, study page, licence prep). Pure upsell links are not rendered in the app and are `web-only` before hydration: the sidebar's Upgrade card (app shell), "unlock it" (today sheet, coach plan), the licence-prep banner, and "Upgrade" and "See it all" on the progress page. The tutor's cap message drops "Upgrade…" and "Grab a top-up pack" in the app.
          - Stale tour copy: the dashboard tour (`tutor-navigator.tsx`) and two Licence Prep tour steps plus the Account plan step (`route-navigator.tsx`) said Free's lessons and the eye test were locked. All now say they're on every plan.
        - **Tests:** `tests/native-shell-signed-in.test.ts`. It renders `Paywall`, `SchoolPlanPicker` and `SchoolBillingActions` from real server markup, hydrated under the app and browser user agents, and asserts no `R\d`, no "Compare plans", no buy link and no button in the app, with browsers unchanged. It also checks the route refusal, `upgradeHref`, a reviewed list of every file with a literal `/account/billing?buy=` link, and the tour copy. Every guard was mutation-checked. A separate file rather than an extension of `native-shell-marketing.test.ts`, because these are hydrated client components, not static pages.
     2. **8.2 Reporting AI output in the app** *(merged in #147; migration 0048 applied in production on 2026-12-16)*.
        - **Built.**
          - `ReportAiOutput` (`src/components/ai/report-ai-output.tsx`): a small "Report" with a flag icon on every assistant message in the tutor, the scanner result, the coach plan (both the plan card and the dashboard's Today sheet, which show the same `/api/coach` text), the session recap and the second opinion. It opens the shared `Dialog` with three reasons (offensive or harmful; unsafe or wrong road advice; something else) and an optional note, sends in place, and shows a "Thanks, we'll look at it." toast. No `mailto:`, no new window. The tutor's "AI answers can be wrong" caption stays, and the dialog repeats it.
          - `POST /api/ai-report` (`src/app/api/ai-report/route.ts`): a per-IP hourly limit first (`limitAiReport`, 30), a body cap on the bytes received (32 KB), then auth (401), validation (`src/lib/ai/report.ts`), and a per-account daily limit (20). It stores the surface, the provider or model (the tutor's `x-tutor-provider`; the scanner and coach send the `model` their routes already return), the reason, the note, the reply and the learner's question. Text is cut, not refused, to about 4 KB (reply 3,000, question 1,000, note 500 characters). The row is written with the learner's own session, so RLS is what lets it in. Then it emails support through `sendEmail`, best-effort: a failed or unconfigured email never fails a stored report. Demo mode accepts and drops, and the dialog doesn't call the server at all there.
          - Migration `supabase/migrations/0048_ai_content_reports.sql`: append-only. RLS on; a learner may insert only their own row; nobody reads through the API, their own rows included; no role has `UPDATE`; rows go when the account is deleted. The admin reads with the service role at **`/admin/ai-reports`** (new tab, same `ADMIN_EMAILS` gate as refunds, re-checked in the page).
          - Email rather than the billing outbox: the row is already the durable record, so a lost email only loses the nudge, not the report.
          - `/privacy` and the Data safety answers (`store-listing.md`, Messages row) now say reports are stored.
        - **Tests:** `tests/ai-report-route.test.ts` (no auth, both limits, the size cap, truncation, demo mode, the insert shape with the session's user id, a failing or throwing email, a failed insert); `tests/ai-report-migration.test.ts` (PGlite with Supabase's default grants: insert-own only, no reads, no updates, anon refused, service-role read, cascade, check constraints in step with the route); `tests/ai-report-surfaces.test.ts` (each surface renders Report; the dialog posts in place, thanks in demo mode without a request, and keeps itself open on failure). Mutation-checked.
     3. **8.3 `/privacy` disagrees with the code** *(merged in #147; P9 landed with #144)*. P1–P8 and P10 from store-listing.md §2.4 are in, each re-checked against the code first: Vercel Web Analytics and Speed Insights and what they collect; Cloudflare Turnstile; Upstash keyed on the account ID or the IP; PostHog linked to the account, with error reports, first-touch campaign tags and IP-derived location; no adverts and no payments in the Android app; tutor history kept on the device; the driving-school link; and the Android app named in the intro. Plus a line on AI reports (8.2). `PAGE_UPDATED["/privacy"]` is now 2026-12-15. **P9** (the `/delete-account` link) landed with #144, in the rights section; this change doesn't add a second one. Test: `tests/privacy-and-help-copy.test.ts`.
     4. **8.4 Privacy link and not-affiliated line in the app** *(merged in #147)*. Account → Help & support now links to More ways to reach us, Privacy, Terms and About, with the muted line "K53 Mentor AI is independent and not affiliated with the Department of Transport, the RTMC or any testing centre." (`NOT_AFFILIATED` in `src/lib/constants.ts`). Not `web-only`. Test: `tests/privacy-and-help-copy.test.ts`.
   - **Not gaps:**
     - In-app account deletion exists and works in the app. The web URL `/delete-account` is merged in #144. The Data safety form needs that page live.
     - "Shows ads" on the Free card is the known copy gap below.
     - **PostHog session replay** was on in the project and recording visitors' screens, which `/privacy` and the Data safety answers don't allow. It was turned off in the PostHog project on 2026-12-16, and `src/lib/analytics.ts` now sets `disable_session_recording: true`, so it stays off whatever the project setting says (test: `tests/analytics-init.test.ts`). `/privacy` and `/delete-account` now say PostHog never records the screen. Recordings made before then expire after 30 days, or delete them in PostHog → Replay.

8a. **Account deletion** *(merged in #144 and #145; your steps are below)*. Play requires a way to delete the account from inside the app, and a web page for the Data safety form's "Delete account URL".
   - **In the app.** Account → Account actions → **Delete account** (`src/app/(app)/account/page.tsx`). It asks for `DELETE`, then the password, or for a Google-only account an emailed 6-digit code. `POST /api/account/delete` cancels every live Paystack subscription, refunds the latest plan payment if it's inside the money-back window, refuses a driving-school owner until the school is handed over or closed, and then hard-deletes the auth user. Neither the route nor `/send-code` refuses the store app, and they mustn't. Verified with the `K53MentorApp/2 (android)` user agent: the route in vitest (production mode) and the dialog in Playwright (demo mode). The dialog shows no price and no buy link. After deletion the app goes `/` → 307 `/dashboard` → `/login`, with no loop and no error page.
   - **Fixed on the way.** The store provider lives in the `(app)` layout, so the navigation to `/` after deletion or sign-out unmounted it and cancelled its debounced save. The cleared state never reached localStorage. In demo mode the "deleted" profile came straight back. In production, a deleted account's history stayed on the device until an app page was next opened. The provider now flushes on unmount (`use-study-store.tsx`; `tests/store-unmount-flush.test.ts`).
   - **Demo mode** has no server account. The dialog now says it clears only this device. `/delete-account` tells people without an account to clear app storage or site data.
   - **The page.** `/delete-account` is public and static (`○`), uses the legal-page layout, and is in the sitemap. It's linked from the footer, `/privacy` (Your rights) and `/contact` (POPIA), with none of those links `web-only`. It covers: the in-app steps; forgot-password; an email request to `support@k53mentorai.co.za` for anyone who can't sign in or no longer has the app; paid plans (no prices or buy links); school owners; users without an account; and a deleted-vs-kept list. The list lives in `src/lib/account/deletion-retention.ts`, and each row cites the migration or code behind it.
   - **Tests.** `tests/delete-account-page.test.ts` checks the page names K53 Mentor, has the steps (and the dialog really has those labels), shows no price or buy link, and is linked from all three places. It also reads every migration: each table that references `auth.users` must appear in the deleted-vs-kept list, and every "deleted" claim must end on `ON DELETE CASCADE`. `tests/account-delete-store-app.test.ts` covers the routes with the app user agent, demo mode, and the dialog copy. Every guard was mutation-checked.
   - **Retention findings: fixed in #145** (billing-reviewed; summary below). Owner steps are in the next bullet.
     1. **Fixed: an owed refund survives deletion.** Migration `0047_pending_refunds_survive_deletion.sql` makes `pending_refunds.user_id` nullable with `ON DELETE SET NULL`, so deleting the account unlinks the row instead of deleting it. The cron, the refund webhooks and `/admin/refunds` pay and settle it by its Paystack transaction reference. The delete route now uses the same lifecycle as cancellation: it writes the "requested" notice, claims the guarantee, queues the row and only then calls Paystack (`processRefund`). A refusal ("insufficient balance") or an exception leaves the row queued or parked with an operator alert, and the account is still deleted. Only when no row can be written at all does the route keep the account, release the claim and answer `refund_record_failed` (502), because deleting then would lose the debt. Before deleting, the route copies the learner's email onto each row still owed (`receipt_email`) so the receipt can reach them. 0047's trigger clears it in the same write that settles the row (Paystack-processed or EFT recorded). The receipt is reworded for a deleted account. `/admin/refunds` shows these rows as "Deleted account" with the snapshot email for an EFT. Tests: `tests/account-delete-refund.test.ts` (end to end on real Postgres with the real migrations) and `tests/pending-refunds-deletion-sql.test.ts`. Every guard was mutation-checked.
     2. **Fixed: the outbox is purged.** The daily refund cron (`/api/cron/refunds`) deletes `billing_email_outbox` rows **sent** more than 30 days ago (`BILLING_EMAIL_RETENTION_DAYS`). Unsent rows, including ones being retried, are never purged. Why 30 days: the interrupted-claim sweep reads `-requested` rows from the last 14 days, and each alert's outbox id is also its dedupe key across up to 14 daily retries. 30 days covers both, with two weeks of missed cron runs to spare. A purge failure is logged and never fails the refund pass. Test: `tests/billing-outbox-purge.test.ts`.
     3. **Fixed, behind optional env vars: PostHog person delete.** After the response (`after()`), the route calls PostHog's `POST /api/projects/:project_id/persons/bulk_delete/` with `{ distinct_ids: [userId], delete_events: true, delete_recordings: true }` (`src/lib/analytics-server.ts`). It's a no-op until `POSTHOG_PERSONAL_API_KEY` and `POSTHOG_PROJECT_ID` are set. It never throws, times out after 5 s, and logs the user id on failure so you can finish by hand. **Confirm it against PostHog's API docs before enabling.** The path, body and `person:write` scope match PostHog's persons API reference as read through the PostHog connector on 2026-12-15. The live API couldn't be called from the build environment. Test: `tests/analytics-person-delete.test.ts` (mocked `fetch`).
     4. **Kept by design and cited on the page:** `pending_refunds` (unlinked, payment reference kept; the email only while owed), `payment_events` (no user column), `partner_commissions` and `partner_first_payments` (user UUID kept for financial history), `email_suppressions` (must outlive deletion), and school records (members detached, audit columns `SET NULL`).
     5. **Checked read-only through the connectors on 2026-12-15, and the page now says so:**
        - **Supabase:** the organisation is on the **Free** plan. Supabase's docs say scheduled daily backups exist only on Pro (7 days), Team (14) and Enterprise (30). The page now says the current plan includes no scheduled backups. *Separately: production has no restorable backup today. Consider Pro, or a scheduled `supabase db dump`.*
        - **Resend:** the account is on the **Free** plan (100 emails a day, 3,000 a month). Resend publishes 30-day retention for email content and logs on every plan, and the page now says 30 days.
   - **Your steps for 8a:**
     1. *(Done 2026-12-16: applied in production and checked.)* **Apply migration `0047_pending_refunds_survive_deletion.sql` in production *before* deploying this branch.** Use the SQL editor; it's safe to re-run. Without it, the new route's receipt snapshot fails (logged, deletion continues), `/admin/refunds` can't read `receipt_email`, and an owed refund still cascades away. Check it afterwards: `select is_nullable from information_schema.columns where table_name='pending_refunds' and column_name='user_id'` returns `YES`, and `select confdeltype from pg_constraint where conname='pending_refunds_user_id_fkey'` returns `n`.
     2. **PostHog person delete (optional).** Create a personal API key with only the `person:write` scope (PostHog → Account settings → Personal API keys). In Vercel → Settings → Environment Variables, set **Production**: `POSTHOG_PERSONAL_API_KEY` = the key, `POSTHOG_PROJECT_ID` = the numeric project ID (Project settings). Set `POSTHOG_API_HOST` only for a US project behind a proxy; the default is derived from `NEXT_PUBLIC_POSTHOG_HOST` (EU → `https://eu.posthog.com`). Before you rely on it, confirm the endpoint against PostHog's API docs, then test with a throwaway account: delete it and check the person is gone under **Persons**. Redeploy after setting the variables.
     3. *(Done 2026-12-16.)* **PostHog data retention, the backstop.** Event retention is set to **3 months** (PostHog clears older events once a month). `ANALYTICS_RETENTION_MONTHS` in `src/lib/account/deletion-retention.ts` holds the same number, and `/delete-account` and `/privacy` state it. If you change it in PostHog, change the constant too.
     4. **Completion time for emailed requests.** Decide the most days you'll always meet, for example 30, and set `BUSINESS.deletionRequestDays` in `src/lib/constants.ts`. The page shows it only once it's set.
     5. **Information Officer.** Set `BUSINESS.informationOfficer` (POPIA s55; usually you). It then appears on `/delete-account`, `/contact` and `/privacy`.
     6. **Backups.** If you upgrade Supabase to a plan with backups, update the "Database backups" row in `src/lib/account/deletion-retention.ts` with that plan's retention (Pro: 7 days). If Resend's plan or retention changes, update the "Emails we have already sent you" row.

### C. Feature phases (details in `plan.md`)

9. **Phase 1b: Google sign-in in the app.** Use the system browser plus an App Link back. PKCE must complete in the WebView's cookie jar. This needs item 7's App Links first.
10. **Phase 2: Google Play Billing.** Prerequisites:
    - You decide whether Play prices match web prices (Google keeps 15%).
    - A Google Cloud service account with Play Developer API access.
    - A Pub/Sub topic for real-time notifications.
    - A billing review. This rewrites billing invariant 1, so update `.claude/skills/paystack-billing` and `CLAUDE.md` in the same change.
    - Bump `SHELL_VERSION` to 3 (2 is App Links) and gate on it.
11. **Phase 3: ads in the app.** AdMob, or Google's WebView API for Ads, for free users only.
12. **Phase 4: iOS.** Needs a Mac or macOS CI and the Apple Developer Program. You also need to choose between Apple payments and no AI features in the iOS app (plan.md, phase 4).

## Owner actions

| Action | Unblocks |
|---|---|
| Confirm the app ID `za.co.k53mentorai.app`; it is permanent after the first upload | 4 |
| Create the upload keystore and add the four GitHub secrets ([Release signing](#release-signing)) | 2, 4 |
| Create the Play Console developer account | 4 |
| After the first Play upload: put the app-signing SHA-256 in Vercel's `ANDROID_APP_LINK_SHA256` and redeploy ([App Links](#app-links)) | 7 |
| Change the Supabase **Reset Password** template to `token_hash` ([App Links](#app-links)) | 7 |
| Fill in the Play listing, Data safety and App content from [`store-listing.md`](./store-listing.md), and upload `mobile/store/` graphics (8.1–8.4 merged in #147 and 0048 applied; `/delete-account` is live since #144) | 8 |
| Pick the public contact email for the listing: the support inbox, never a personal address | 8 |
| Create the two reviewer accounts on production (free; and one with the tutor, bought on the website), and put their credentials only in Play Console → App access | 8 |
| Play Console → App content → **Data safety**: answer "Yes, users can request deletion", enter `https://k53mentorai.co.za/delete-account` as the Delete account URL, and check that Play accepts it | 8 |
| Optional: set `POSTHOG_PERSONAL_API_KEY` + `POSTHOG_PROJECT_ID` in Vercel after confirming the endpoint. Until they're set, `/delete-account`'s promise that we ask PostHog to delete your events isn't carried out; the 3-month retention still applies ([8a](#b-before-play-production-review)) | 8a |
| Decide `BUSINESS.deletionRequestDays` and `BUSINESS.informationOfficer` in `src/lib/constants.ts` ([8a](#b-before-play-production-review)) | 8a |
| Decide whether Play prices match web prices | 10 |
| Decide iOS: Apple payments or no AI features | 12 |
| *(Optional)* Allow `dl.google.com` in the Claude cloud environment so sessions can build the APK locally instead of waiting on CI | speed |

Done on 2026-12-16: migrations 0047 and 0048 applied in production and checked; PostHog event retention set to 3 months; PostHog session replay turned off in the project and in code. PostHog's "Discard client IP data" is on, so PostHog stores no IP address (the Data safety location answer is still Yes, because of Vercel Web Analytics).

## Release signing

Do this on your own computer, once. Never commit the keystore, and never paste it or its passwords into a chat or an issue.

1. **Create the upload keystore.** You need a JDK for `keytool`; Android Studio bundles one.
   ```bash
   keytool -genkeypair -v \
     -keystore k53-mentor-upload.jks \
     -alias upload \
     -keyalg RSA -keysize 4096 \
     -validity 10950 \
     -dname "CN=K53 Mentor AI, O=K53 Mentor AI, C=ZA"
   ```
   - The validity is 30 years. Play requires a key valid past 22 October 2033.
   - keytool writes PKCS12 by default, which has a single password. When asked for a key password, use the keystore password.
2. **Back it up now.** Put the `.jks` file and its password in your password manager, plus at least one other safe place. If you lose the upload key, Play support can reset it under Play App Signing, but that takes days and blocks every release. The alias is `upload`.
3. **Base64-encode it** for GitHub. This command produces one line with no wrapping:
   ```bash
   base64 -w0 k53-mentor-upload.jks > k53-mentor-upload.jks.b64   # Linux
   base64 -i k53-mentor-upload.jks -o k53-mentor-upload.jks.b64   # macOS
   ```
4. **Add four repository secrets.** Go to GitHub → the repo → **Settings → Secrets and variables → Actions → New repository secret**:

   | Secret | Value |
   |---|---|
   | `ANDROID_UPLOAD_KEYSTORE_BASE64` | the contents of `k53-mentor-upload.jks.b64` |
   | `ANDROID_UPLOAD_KEYSTORE_PASSWORD` | the keystore password |
   | `ANDROID_UPLOAD_KEY_ALIAS` | `upload` |
   | `ANDROID_UPLOAD_KEY_PASSWORD` | the same password (PKCS12) |

   Then delete the `.b64` file. The workflow sets `ANDROID_UPLOAD_KEYSTORE_PATH` itself, so it isn't a secret.
5. **Run the workflow.** It must be on `main` first (item 5). Go to **Actions → Mobile (Android release) → Run workflow**, optionally with a `version_name` such as `1.0.0`. Alternatively, push a tag: `git tag android-v1.0.0 && git push origin android-v1.0.0`.
   - A missing secret fails the first step and names the secret.
   - The run summary shows the version, and the upload certificate's SHA-256 so you can compare it with Play Console.
   - Download the `k53-mentor-release-aab-…` artifact.
6. **First upload to Play.** In Play Console, go to the app → **Test and release → Internal testing → Create release**.
   - Accept **Play App Signing**, with the default "Google-generated key". Google then holds the app-signing key, and your keystore becomes only the *upload* key.
   - Upload the AAB.

**Versioning.**
- `versionCode` is the release workflow's run number plus 100, so every run is higher than the last. Play rejects a repeated or lower code. A run that fails before upload just skips a number, which is fine.
- If the workflow is renamed or recreated, its run number restarts. Raise the offset in the workflow, or pass `version_code` by hand above the last code on Play.
- `versionName` is the tag (`android-v1.2.0` gives `1.2.0`) or the `version_name` input, and defaults to `1.0.<run>`.

## App Links

Item 7. Three steps, in this order.

1. **Fingerprints into Vercel** (after the first Play upload, item 4).
   - Go to **Play Console → Test and release → App integrity → App signing** and copy the **App signing key certificate** SHA-256. It looks like `AB:CD:…`, 32 pairs. Don't use only the upload key's fingerprint from the workflow summary: Play re-signs every install with the app-signing key, so App Links would never verify.
   - Optionally add the upload key's SHA-256 after a comma. That verifies APKs you sign yourself with the upload key, outside Play.
   - Never add the debug key (`04:4C:40:82:…:C2:09`). The site drops it anyway.
   - In Vercel → the project → **Settings → Environment Variables**, set `ANDROID_APP_LINK_SHA256` for **Production** to `<app-signing SHA-256>` or `<app-signing SHA-256>,<upload SHA-256>`. Redeploy production; Vercel only applies env changes to new deployments.
   - Check it: `curl -i https://k53mentorai.co.za/.well-known/assetlinks.json`. Expect `HTTP/2 200`, `content-type: application/json`, no `location` header, and your fingerprint under `sha256_cert_fingerprints`. Google's checker should say it's valid: `https://digitalassetlinks.googleapis.com/v1/statements:list?source.web.site=https://k53mentorai.co.za&relation=delegate_permission/common.handle_all_urls`.
2. **Reset Password template** (Supabase dashboard → **Authentication → Emails → Templates → Reset Password**; custom SMTP is already on). Replace the `{{ .ConfirmationURL }}` link with:
   ```html
   <a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery&next=%2Freset-password%2Fupdate">
     Reset your password
   </a>
   ```
   Keep the rest of the template. Save, reload the page and check it stuck. Then test on the website: request a reset, open the email **on a different device**, and expect the "Set a new password" form and a working update. The other three templates are already `token_hash` and need no change. Why this is safe now: [`supabase-auth-setup.md`](../ops/supabase-auth-setup.md) §3.
3. **Check verification on a phone** with a Play-installed build (internal testing), over `adb`:
   ```bash
   adb shell pm get-app-links za.co.k53mentorai.app
   ```
   Expect `k53mentorai.co.za: verified`. Android verifies at install, so after fixing the site, force a re-check:
   ```bash
   adb shell pm verify-app-links --re-verify za.co.k53mentorai.app
   adb shell pm get-app-links za.co.k53mentorai.app
   ```
   `legacy_failure` or `none` means the site's file or fingerprint is wrong. Test a link without email: `adb shell am start -a android.intent.action.VIEW -d "https://k53mentorai.co.za/auth/callback" za.co.k53mentorai.app`. It should open the app on the login page with "couldn't finish that sign-in".

**Debug builds** (the CI APK) aren't signed with a key `assetlinks.json` lists, so they never auto-verify. On Android 12+ approve the domain by hand for testing:
```bash
adb shell pm set-app-links-user-selection --user cur --package za.co.k53mentorai.app true k53mentorai.co.za
adb shell pm get-app-links --user cur za.co.k53mentorai.app   # expect "User-selected: … selected"
```
Or on the phone: **Settings → Apps → K53 Mentor → Open by default → Add link → k53mentorai.co.za**.

## Device test script

Item 3. It takes about 30–40 minutes on one Android phone. Run the checks in order: the first needs a fresh install, and later ones create an account.

### Before you start

- **Phone.** Android 8 or newer (the app's `minSdk` is 26). Note the model, the Android version and the **Android System WebView** version (Settings → Apps → show system apps → Android System WebView). The WebView must be **100 or newer**. Lower versions get the error page by design.
- **The APK.**
  1. Go to GitHub → **Actions → Mobile (Android)**.
  2. Open the newest green run on `main` ([run 48538666924](https://github.com/utayannaidoo/K53-mentor-ai/actions/runs/48538666924), kept until 24 December).
  3. Under **Artifacts**, download `k53-mentor-debug-apk` and unzip it to get `app-debug.apk`.

  Once that expires, use **Run workflow** on the same page to build a fresh one.
- **Install it.** Use either method:
  - With `adb`: `adb install -r app-debug.apk`.
  - Without: copy the file to the phone and open it from Files. Allow "Install unknown apps" for Files when asked. If Play Protect warns about an unknown app, choose **Install anyway**; it's a debug build, not from Play.
- **Accounts.**
  - An email address you can read on the phone, for a new signup.
  - For check 10, a **paid** account, because the app can't sell plans. Use one that already paid on the website, or mark check 10 *blocked*.
- **Optional, with `adb`.** Run `adb logcat -s Capacitor` during the first launches. Check 2 reads it.

### Checks

1. **First launch offline.** Straight after installing, turn on airplane mode and open the app.
   - **Expect** the bundled "K53 Mentor couldn't load" page with **Try again** and a hint to update Android System WebView.
   - Turn airplane mode off and tap **Try again**. **Expect** the K53 Mentor login page.
2. **Look.** Close the app from recents and reopen it, in light mode and then in dark mode.
   - **Expect** the home-screen icon to be the mint mark, shaped like your other icons, labelled "K53 Mentor".
   - **Expect** the splash to show the mark on cream (dark background in dark mode), then the page with no white flash and no browser address bar.
   - With logcat, **expect** neither `Invalid url, using fallback` nor `System WebView is not supported`. The first means pages are going through Capacitor's lossy proxy.
3. **System bars.** On the login page, and on the dashboard after check 5, in light and dark mode.
   - **Expect** the top header not to sit under the status bar (clock, battery).
   - **Expect** the bottom tab bar not to sit under the gesture or navigation bar.
4. **Sign up.** Tap **Create account** and fill in name, email and password.
   - **Expect** no "Continue with Google" button.
   - **Expect** the security check (Turnstile) to load and pass.
   - **Expect** the "check your inbox" panel, and the email to arrive.
   - Tap the link. Until App Links are set up ([App Links](#app-links)), it opens in the phone's browser, which is known gap item 7, not a failure; come back to the app. Once they are, check 11 covers it.
5. **Sign in and out.** Sign in with the new account.
   - **Expect** the onboarding or the dashboard.
   - Sign out from Account. **Expect** the login page.
   - Sign in again.
6. **Study and persistence.**
   - Answer about five practice questions, finish a mini mock, and flip a few flashcards.
   - Swipe the app away from recents and reopen it.
   - **Expect** to still be signed in, with the answers and progress kept.
7. **Back button.**
   - Go Dashboard → Study → a practice session, then press Back repeatedly.
   - **Expect** each press to step back a page, and Back on the dashboard to leave the app.
   - **Fail** if Back ever loops, for example to `/login` and straight back to the dashboard, or traps you on a page.
8. **Offline after a normal launch.**
   - With the app open, turn on airplane mode and open a page you haven't visited yet. **Expect** the site's own "You're offline" page.
   - Pages you've already visited should still open.
   - Turn airplane mode off. **Expect** everything to work again.
9. **Free account: nothing for sale, no ads.** Still on the new free account:
   - **Expect** no ads anywhere: dashboard, study pages, mock results.
   - On **Account → Billing**, **expect** the "Free / Current" card and "Plans can't be bought in the app yet.", with no prices, no plan buttons, no monthly/annual toggle and no mention of Paystack.
   - In **Tutor**, **expect** the upgrade card. Tapping it should lead to Billing and never open a payment page.
   - Open any guide from the dashboard and scroll to the footer. **Expect** no "Pricing" link and no price anywhere. Then open **For driving schools** from the footer. **Expect** no plan prices and no "See pricing" button.
10. **Paid account.** Sign out, then sign in with the paid account.
    - **Expect** the tutor to answer a question.
    - **Expect** no ads anywhere.
    - On Billing, **expect** the plan name and **Cancel plan**, with no **Update card** and no **Resume**. **Don't press Cancel.**
11. **Email links open the app** (item 7). Needs a build from this change (`K53MentorApp/2`). Before you start, either install from Play internal testing after the [App Links](#app-links) steps, or approve the domain by hand for a debug build (same section). Run `adb shell pm get-app-links za.co.k53mentorai.app` and note the state.
    - Sign out. Tap **Forgot password**, enter the account's email, send. Then press Home (leave the app running) and open the email on the same phone.
    - **Expect** tapping the link to switch to the K53 Mentor app (no browser, no "Open with" chooser) on "Set a new password". Set one, and **expect** "Password updated" then the dashboard. *Blocked* until the Reset Password template change.
    - Sign out and create a second account with another address you can read on the phone. When the "check your inbox" panel shows, swipe the app away from recents. With the app **closed**, tap the confirmation link. **Expect** the app to start and land signed in on onboarding or the dashboard, not signed out on `/login`.
    - Swipe the app away and reopen it from the launcher icon. **Expect** still signed in, and no "link expired" message.
    - **Fail** if a link to any other page of the site (for example `https://k53mentorai.co.za/pricing` from an email or chat) opens the app instead of the browser.

### Not failures (known and tracked)

- The Free card lists "Shows ads" although the app shows none (accepted until phase 3).
- Email links open in the browser on an APK older than this change, or before the [App Links](#app-links) owner steps.
- There's no Google sign-in (phase 1b).

### Results

Device: _model_ · Android _version_ · WebView _version_ · tested _date_ by _name_

| # | Check | Result (pass / fail / blocked) | Notes |
|---|---|---|---|
| 1 | First launch offline | | |
| 2 | Look | | |
| 3 | System bars | | |
| 4 | Sign up | | |
| 5 | Sign in and out | | |
| 6 | Study and persistence | | |
| 7 | Back button | | |
| 8 | Offline after a normal launch | | |
| 9 | Free account | | |
| 10 | Paid account | | |
| 11 | Email links open the app | | |

For a failure, add a screenshot (power + volume down), what you tapped and what you expected. A failure in checks 9 or 10 is a store-policy problem, so fix it before Play.

## Learned the hard way

- **Node 24 for `mobile/`.** The Capacitor 9 CLI refuses older versions. In a cloud session, run `export PATH=/opt/node24/bin:$PATH`. The web app stays on Node 22.
- **No Android SDK in cloud sessions.** `dl.google.com` is blocked by the environment's network policy, so Gradle builds happen in CI. Push a change under `mobile/**` and watch with `gh api "repos/utayannaidoo/K53-mentor-ai/actions/runs?branch=<branch>"`.
- **`capacitor.config.js` writes `www/app-config.js`** (gitignored) every time a `cap` command loads it. That file is how the bundled error page knows where "Try again" goes. Run `npm run sync` after any config edit.
- **`tar` override.** `@capacitor/cli` 9.1.1 pins a vulnerable `tar` 7. `mobile/package.json` overrides it to `^8.1.7`, and `cap add` was verified working with it. Re-check when bumping Capacitor.
- **Android page loads.** Capacitor injects its bridge with `DOCUMENT_START_SCRIPT`. Without that, it proxies HTML through `HttpURLConnection`, which drops headers, reports 200 and swallows redirects, and that breaks Supabase auth. `android.minWebViewVersion: 100` keeps old WebViews off that path.
- **`errorPath` also fires on HTTP errors** (404 and 500 main-frame responses), not only on network failure. That's why the page says "couldn't load" rather than "offline".
- **The hydration rule.** `useNativeShell()` answers "browser" while hydrating, so an effect that runs on mount must call `currentNativeShell()`. `tests/native-shell-ads.test.ts` proves it: remove the live check from `AdUnit` and AdSense loads inside the app.
- **`SHELL_VERSION`.** Bump it whenever the binary gains a native capability, and gate web features on `shell.version`. Web deploys reach installed apps instantly; binaries don't.
- **The tag is not security.** Anyone can send or strip `K53MentorApp/…`. It decides what the app *offers*; entitlements stay server-side.
- **Component tests work now.** `vitest.config.ts` compiles JSX (`oxc.jsx`), so a `.test.ts` file can render a component under `// @vitest-environment jsdom`.
- **One mark, one renderer.** The brand mark is `public/favicon.svg`: a mint gradient tile, white legs and blue dashes. `scripts/brand-mark.mjs` copies its geometry and draws every PNG of it: `scripts/gen-icons.mjs` for the web, `mobile/scripts/gen-native-assets.mjs` for the apps. If the svg changes, change brand-mark.mjs and rerun both. `gen-icons.mjs` used to draw an older route-green mark; the committed PNGs had been made separately.
- **The dark splash is followed by a cream WebView.** The `-night` splash is dark, but `backgroundColor` in `capacitor.config.js` is one colour (cream). In dark mode, a launch goes dark splash → cream → dark page. Fixing it means the WebView background following the system theme natively (in `MainActivity`), which is a binary change.
- **App Links verify at install, not at launch.** Android fetches `assetlinks.json` when the app is installed or updated. If the file was wrong then, fixing the site doesn't help that install until `pm verify-app-links --re-verify` or a reinstall.
- **A link only reaches the app when it starts on our domain.** `{{ .ConfirmationURL }}` links start on `*.supabase.co` and redirect, and Android won't hand a redirect inside the browser to an app. That's why every email template has to link to `{{ .SiteURL }}/auth/callback` directly.
- **Capacitor doesn't load an App Link itself.** `BridgeActivity` only passes intents to plugins, so without `MainActivity`'s handler the app would open on `/dashboard` and drop the link. `BridgeActivity.load()` calls `onNewIntent(getIntent())` right after creating the bridge, which is how the launch intent reaches the same handler.
- **Hiding prices: redirect or `web-only`, never a hook.** Public pages are static, so `useNativeShell()` can only hide something after hydration, and the app would show it until then. Mark incidental price or buy text `web-only` (hidden before first paint), and add a whole sales page to `storeAppRedirectPath`. React splits `R{price}` into separate text nodes (`R<!-- -->199`), so a test that looks for prices node by node finds none. `visibleInApp` in the marketing test reads the text of the whole tree instead.
- **A known copy gap.** In the app, the Free plan card lists "Shows ads" although the app shows none until phase 3. This was accepted rather than filtering plan copy by string.

## Checks for any mobile change

- Anything outside `mobile/` changed: at the root, run `npm run typecheck && npm run lint && npm run test && npm run build`.
- `mobile/` changed: the **Mobile (Android)** workflow must be green on your branch.
- Shell gating changed: `tests/native-shell.test.ts`, `tests/native-shell-ads.test.ts` and `tests/native-shell-marketing.test.ts` must still pass, and must still fail if you remove the guard they test.
