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

## In progress in another session

**Brand icons and splash, plus the signed release build**: items 1 and 2 below. That session works on branch `claude/mobile-icons-release`, based on this one. Check that branch before starting either item, and merge it before item 3.

## What's left, in order

### A. Before Play internal testing

1. **Brand icons and splash** *(other session)*. Replace Capacitor's defaults in `mobile/android/app/src/main/res/` and `mobile/ios/App/App/Assets.xcassets/` with the route-green mark from `scripts/gen-icons.mjs`. Generate them; don't hand-draw.
2. **Signed release build** *(other session, plus an owner step)*. Add a release signing config read from env, and a workflow that builds a signed AAB. You create the upload keystore and add it as GitHub secrets; the other session documents the exact steps here.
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
| Create the upload keystore and add the four GitHub secrets (steps go here from the other session) | 2, 4 |
| Create the Play Console developer account | 4 |
| Decide whether Play prices match web prices | 10 |
| Decide iOS: Apple payments or no AI features | 12 |
| *(Optional)* Allow `dl.google.com` in the Claude cloud environment so sessions can build the APK locally instead of waiting on CI | speed |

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
- **A known copy gap.** In the app, the Free plan card lists "Shows ads" although the app shows none until phase 3. This was accepted rather than filtering plan copy by string.

## Checks for any mobile change

- Anything outside `mobile/` changed: at the root, run `npm run typecheck && npm run lint && npm run test && npm run build`.
- `mobile/` changed: the **Mobile (Android)** workflow must be green on your branch.
- Shell gating changed: `tests/native-shell.test.ts` and `tests/native-shell-ads.test.ts` must still pass, and must still fail if you remove the guard they test.
