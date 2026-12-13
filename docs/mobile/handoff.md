# Mobile apps — handoff

Last updated: 13 December 2026. Read `docs/mobile/plan.md` first for the decisions and why. This doc covers where things stand, what's left in order, and what earlier sessions learned the hard way.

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

6. ✅ **Marketing pages inside the app** *(branch `claude/mobile-pricing-gating`)*. The app now sees no plan prices and no links to buy on the website. Browsers see exactly what they did, and every page stays static (`○`). There are two mechanisms, both in `src/lib/native/shell.ts`:
   - **Middleware redirect** for the pages that exist to sell the plan. `storeAppRedirectPath` sends `/` to `/dashboard` and `/pricing` to `/account/billing`. It runs after the canonical-host and stranded-auth redirects and before `updateSession`, so it costs no auth round-trip. Client-side `<Link>` navigations and prefetches are RSC fetches that pass through middleware too; the router follows the 307. This was verified with Playwright both with the service worker blocked (the 307 is visible) and with it allowed (the SW follows the redirect itself, with the same result).
   - **Pre-paint `web-only` class** for incidental text on pages the app does show. An inline script at the top of the root layout's `<head>` sets `<html data-native-shell="android|ios">`, and globals.css hides `.web-only`. It was chosen over a `useNativeShell()` island because an island only hides after hydration, which can take seconds on a low-end phone. It's applied to: the nav and footer "Pricing", "Driver's licence prep", `/#features`, `/#faq` and `/#how` links; the school plan prices and "See pricing" on `/for-driving-schools`; the "pricing lists the plans" clause on `/about`; `PricingSection` (as a second line behind the redirect); and the `AdUnit` slot, whose server-rendered "Remove ads" link used to show until hydration.
   - **Audited, and left as they are:** the guides, `/k53-questions`, `/road-signs`, `/free-quiz`, `/contact` and `/sources`, which have no prices or plan CTAs. `/terms`, `/refunds` and `/privacy` describe paid plans and Paystack in legal terms, with no amounts and no buy links. `llms.txt` and `sitemap.ts` are web-only. After signup, `/signup?plan=…` leads to `/account/billing?buy=…`, whose auto-checkout was already blocked in the app.
   - **Tests:** `tests/native-shell-marketing.test.ts`. Every guard was mutation-checked.
   - **Follow-ups:**
     - Once deployed, confirm on a Vercel preview that the app user agent on `/pricing` gets a 307 rather than a CDN-cached 200. Next runs middleware ahead of its static cache, and `next start` showed exactly that, but it hasn't been observed on Vercel.
     - An app installed before this change may hold a SW-cached `/` or `/pricing`, served only offline. It ages out with the next SW `VERSION` bump.
     - The footer's "Secure payments" badge still shows in the app. It's a trust line, not a price or a CTA.
7. **Email links open the app.** Confirmation, reset and magic links currently open in the phone's browser, so the session lands there, not in the app.
   - Android: add App Links by serving `/.well-known/assetlinks.json` with the **Play app-signing key's** SHA-256, which you copy from Play Console after the first upload, not the upload key. Add the `intent-filter` in `AndroidManifest.xml`.
   - iOS: Universal Links, later.
8. **Store listing.**
   - Data safety form. Declare at least: account email and name (Supabase), study progress, analytics (PostHog, Vercel), and tutor messages sent to the AI providers (DeepSeek, Anthropic, OpenAI). Check against `/privacy`.
   - Content rating.
   - Target audience: learners can be 16–17.
   - Screenshots and feature graphic.

### C. Feature phases (details in `plan.md`)

9. **Phase 1b: Google sign-in in the app.** Use the system browser plus an App Link back. PKCE must complete in the WebView's cookie jar. This needs item 7's App Links first.
10. **Phase 2: Google Play Billing.** Prerequisites:
    - You decide whether Play prices match web prices (Google keeps 15%).
    - A Google Cloud service account with Play Developer API access.
    - A Pub/Sub topic for real-time notifications.
    - A billing review. This rewrites billing invariant 1, so update `.claude/skills/paystack-billing` and `CLAUDE.md` in the same change.
    - Bump `SHELL_VERSION` to 2 and gate on it.
11. **Phase 3: ads in the app.** AdMob, or Google's WebView API for Ads, for free users only.
12. **Phase 4: iOS.** Needs a Mac or macOS CI and the Apple Developer Program. You also need to choose between Apple payments and no AI features in the iOS app (plan.md, phase 4).

## Owner actions

| Action | Unblocks |
|---|---|
| Confirm the app ID `za.co.k53mentorai.app`; it is permanent after the first upload | 4 |
| Create the upload keystore and add the four GitHub secrets ([Release signing](#release-signing)) | 2, 4 |
| Create the Play Console developer account | 4 |
| Decide whether Play prices match web prices | 10 |
| Decide iOS: Apple payments or no AI features | 12 |
| *(Optional)* Allow `dl.google.com` in the Claude cloud environment so sessions can build the APK locally instead of waiting on CI | speed |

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

**App Links (item 7).** `assetlinks.json` must list the SHA-256 of the Play **app-signing** key. Get it from **Play Console → Test and release → App integrity → App signing**. Don't use the upload key's fingerprint from the workflow summary: Play re-signs every install with the app-signing key, so App Links would never verify.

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
   - Tap the link. It opens in the phone's browser; that's known gap item 7, not a failure. Then come back to the app.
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

### Not failures (known and tracked)

- The Free card lists "Shows ads" although the app shows none (accepted until phase 3).
- Email links open in the browser (item 7).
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
- **Hiding prices: redirect or `web-only`, never a hook.** Public pages are static, so `useNativeShell()` can only hide something after hydration, and the app would show it until then. Mark incidental price or buy text `web-only` (hidden before first paint), and add a whole sales page to `storeAppRedirectPath`. React splits `R{price}` into separate text nodes (`R<!-- -->199`), so a test that looks for prices node by node finds none. `visibleInApp` in the marketing test reads the text of the whole tree instead.
- **A known copy gap.** In the app, the Free plan card lists "Shows ads" although the app shows none until phase 3. This was accepted rather than filtering plan copy by string.

## Checks for any mobile change

- Anything outside `mobile/` changed: at the root, run `npm run typecheck && npm run lint && npm run test && npm run build`.
- `mobile/` changed: the **Mobile (Android)** workflow must be green on your branch.
- Shell gating changed: `tests/native-shell.test.ts`, `tests/native-shell-ads.test.ts` and `tests/native-shell-marketing.test.ts` must still pass, and must still fail if you remove the guard they test.
