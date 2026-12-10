# Mobile apps — handoff

Last updated: 10 December 2026. Read `docs/mobile/plan.md` first for the decisions and why. This doc covers where things stand, what's left in order, and what the last session learned the hard way.

## Where things stand

- **Branch.** `claude/stoic-maxwell-b4p6hp`. It isn't merged to `main` and has no PR yet.
- **Works.**
  - A Capacitor 9 shell in `mobile/` loads `https://k53mentorai.co.za/dashboard`.
  - The web app recognises the shell (`src/lib/native/shell.ts`) and keeps Paystack, AdSense and Google sign-in out of it.
  - CI builds a debug APK on every push that touches `mobile/**`. The first run was green: [run 48532486680](https://github.com/utayannaidoo/K53-mentor-ai/actions/runs/48532486680), artifact `k53-mentor-debug-apk`.
- **Verified.**
  - Root typecheck, lint, tests (1,472 plus 14 new), build and axe all pass.
  - `/account/billing` was checked at 375px in light and dark, both as the app and as a browser.
- **Not verified yet.** The app has never run on a real phone, and iOS has never been built.

## Branch `claude/mobile-icons-release`

Items 1 and 2 below are done on `claude/mobile-icons-release`, which is based on this branch. Merge it before item 3.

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
3. **Real-device pass on Android.** Install the debug APK and check:
   - [ ] Sign up with email: the Turnstile challenge loads and the confirmation email arrives
   - [ ] Sign in and sign out
   - [ ] Practice questions, a mock exam and flashcards; progress survives closing the app
   - [ ] The hardware back button moves through pages and exits from the dashboard
   - [ ] Airplane mode before the very first launch shows the bundled error page, and **Try again** recovers
   - [ ] Airplane mode after a normal launch shows the site's own `/offline` page
   - [ ] A web-paid account gets the tutor and sees no ads
   - [ ] A free account sees no ads, `/account/billing` shows no prices, and the tutor shows its upgrade card
   - [ ] Status bar and gesture-bar insets: nothing sits under the system bars (Android 15+ is edge-to-edge)
4. **Play Console** *(owner)*. Create the developer account, the app and the internal testing track, then upload the first signed AAB and enrol in Play App Signing.
5. **Merge to `main`.** `ci.yml` only runs on `main` and on PRs, so open a PR so the web checks run on these changes. The release workflow's manual **Run workflow** button only appears once the file is on `main`.

### B. Before Play production review

6. **Marketing pages inside the app.** `/pricing` and the landing pages are server-rendered with Paystack prices and buy buttons. The app starts at `/dashboard`, but links can still reach them. Hide prices and CTAs there using `useNativeShell()`, which needs a client island because those pages are static. Otherwise, keep app navigation off them.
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
- **A known copy gap.** In the app, the Free plan card lists "Shows ads" although the app shows none until phase 3. This was accepted rather than filtering plan copy by string.

## Checks for any mobile change

- Anything outside `mobile/` changed: at the root, run `npm run typecheck && npm run lint && npm run test && npm run build`.
- `mobile/` changed: the **Mobile (Android)** workflow must be green on your branch.
- Shell gating changed: `tests/native-shell.test.ts` and `tests/native-shell-ads.test.ts` must still pass, and must still fail if you remove the guard they test.
