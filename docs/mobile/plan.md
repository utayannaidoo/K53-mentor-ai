# K53 Mentor mobile apps — plan

Status: **phase 1 started** (December 2026). For the current state, the ordered to-do list and the lessons so far, see [`handoff.md`](./handoff.md).

## Decisions

| | Decision | Why |
|---|---|---|
| Approach | **Capacitor** shell for Android and iOS, loading the live site | One codebase. A web deploy reaches every installed app immediately, with no store release. Study progress, auth and the tutor work exactly as they do on the web. |
| Selling in the Android app | **Google Play Billing** (phase 2) | Play requires its own billing for a digital subscription sold in an app. |
| Until Play Billing ships | The apps **sell nothing** | Paystack may not open inside a store app. Learners who paid on the website still get their plan in the app, because entitlements resolve server-side from `subscriptions`, whatever the client is. |
| Ads in the app | **None until phase 3** | AdSense inside an app's WebView, without Google's WebView ads integration, puts the AdSense account that pays for the website at risk. |

## How the shell works

- `mobile/` is its own package, like `video/`: Node 24, Capacitor 9.1.1, with `android/` and `ios/` committed. The web app's dependencies are untouched.
- `mobile/capacitor.config.js` sets `server.url` to `https://k53mentorai.co.za` (the canonical apex) and `appStartPath` to `/dashboard`, the same start page as the PWA manifest.
- **The user-agent tag.** The shell appends `K53MentorApp/<SHELL_VERSION> (android|ios)` to the user agent. The web reads it in `src/lib/native/shell.ts`: on the server through `nativeShellOfRequest(req)`, and on the client through `useNativeShell()` when rendering or `currentNativeShell()` in effects and handlers. The tag is client-supplied, so it is policy, never security. `tests/native-shell.test.ts` fails if the config and the parser drift apart.
- **`SHELL_VERSION`.** Bump it whenever the binary gains a native capability. Web deploys reach installed apps at once, but binaries update on the user's schedule. So the web must gate native features on `shell.version`, for example "offer Play Billing only when `version >= 2`".
- **Android bridge.** Capacitor injects its JS bridge with `DOCUMENT_START_SCRIPT`, so page loads go straight to the network with headers, redirects, cookies and status codes intact. On WebViews without that feature, Capacitor falls back to proxying HTML through `HttpURLConnection`. That proxy drops response headers, reports every page as 200 and follows redirects silently, which breaks the Supabase auth redirects. `android.minWebViewVersion: 100` sends such devices to the error page instead.
- **Offline.** `mobile/www/offline.html` (`server.errorPath`) covers a first launch with no network, HTTP error pages and stale WebViews. After one successful launch, the site's own service worker serves `/offline`.
- **Preview builds.** `K53_APP_URL=https://<preview>.vercel.app npm run sync` points the app at a preview deployment.

### What the app changes in the web app (phase 1)

| Surface | In a browser | In the app |
|---|---|---|
| `/api/checkout`, `/api/billing/update-card`, `/api/schools/checkout` | unchanged | `403 store_app` before Paystack is called (`refuseInStoreApp`) |
| `/account/billing` | unchanged | Current plan and perks; status, refund state and **Cancel plan** kept. No prices, cycle toggle, buy/resume buttons, card update or `?buy=` auto-checkout. |
| Tutor cap notice | top-up button | "Daily tutor messages used for your plan.", with no price or link |
| `AdUnit` (every ad) | unchanged | Renders nothing; the AdSense script is never requested, even during hydration (`tests/native-shell-ads.test.ts`) |
| Login/signup | Google + email | Email only. Google blocks OAuth in embedded WebViews (`disallowed_useragent`). |

## Phases

### Phase 1: the shell (in progress)

Done:
- [x] Capacitor project, config, offline page
- [x] Web recognises the shell and keeps Paystack, AdSense and Google sign-in out of it
- [x] CI builds a debug APK on every `mobile/**` change (`.github/workflows/mobile-android.yml`, artifact `k53-mentor-debug-apk`)

Remaining before Play internal testing:
- [ ] **Brand icon and splash.** `android/` and `ios/` still carry Capacitor's default icon. Generate them from `public/icon-512.png` (route-green maskable lettermark) and the existing `public/splash/` art.
- [ ] **Real-device pass (Android).**
  - Sign up and sign in with email, including the Turnstile challenge
  - Practice, mocks and flashcards
  - The back button
  - Airplane mode before the first launch and after it
  - A paid web account: the tutor works and no ads show
  - A free account: `/account/billing` shows no prices
- [ ] **Signed release build.** Play App Signing with an upload key held outside the repo; a manual `bundleRelease` workflow that reads the keystore from GitHub secrets.
- [ ] **Play Console.** Developer account, store listing (name, short/long description, screenshots, feature graphic), Data safety form, content rating, target audience (learners can be 16–17), privacy policy URL (`/privacy`).

Remaining before Play **production** review:
- [ ] **`/pricing` and other marketing pages inside the app.** They are server-rendered with Paystack prices and buy buttons. The app starts at `/dashboard`, but marketing links can still reach them. Hide prices and CTAs in the shell, or keep navigation there out of the app.
- [ ] **Email links.** Confirmation, reset and magic links open in the phone's browser, not the app, so the session lands in the browser. Fix this with Android App Links (`/.well-known/assetlinks.json`) and iOS Universal Links (`apple-app-site-association`), so those links open the app.

### Phase 1b: Google sign-in in the app

Open Google OAuth in the system browser (Custom Tabs, or `ASWebAuthenticationSession` on iOS), and return to the app through an App Link to `/auth/callback`. PKCE has to complete inside the WebView's cookie jar, not the browser's. That rules out simply opening the URL; this needs a small design. Then remove the `offersGoogleSignIn` gate.

### Phase 2: Google Play Billing (Android)

**Changes billing invariant 1.** "The Paystack webhook is the only writer of paid tier" becomes "Paystack webhook **or** a verified Play purchase". Update `.claude/skills/paystack-billing` and `CLAUDE.md` in the same change, and review it as a billing change.

- **Native.** Play Billing Library behind a small Capacitor plugin, or `cordova-plugin-purchase`. Bump `SHELL_VERSION` to 2. The billing page offers Play products only when `shell.platform === "android" && shell.version >= 2`.
- **Products.** Play subscriptions `premium` and `premium_plus`, each with monthly and annual base plans mirroring `PLANS` in `src/lib/billing/plans.ts`. The tutor top-up becomes a consumable in-app product. Pass `obfuscatedAccountId` = Supabase user id on every purchase.
- **Server**, all new routes, with the same idempotency and fail-closed rules as the Paystack webhook:
  - `POST /api/play/verify`: purchase token → Google Play Developer API `purchases.subscriptionsv2.get` (service account), check that `obfuscatedAccountId` matches the signed-in user, acknowledge, then write `subscriptions` with `provider = 'google_play'`.
  - `POST /api/play/rtdn`: Real-time developer notifications through Cloud Pub/Sub push, with verified Pub/Sub auth. Handles renewals, grace period, account hold, cancellation, revocation and refunds.
  - Append-only migration: the purchase-token ledger, and the provider values in the `subscriptions` checks.
- **One row per user.** `subscriptions` is `unique (user_id)`. A learner with a live Paystack subscription must not be able to buy on Play, and the reverse, or they pay twice. The billing page shows "Your plan is billed through the website / Google Play" and offers only cancel.
- **Money.** Google keeps 15% of subscription revenue. Decide whether Play prices match web prices. Play refunds go through Play, so the money-back flow in `src/lib/billing/refund-policy.ts` is Paystack-only and needs a Play equivalent or exclusion.
- **Check first.** Find out whether Play's alternative or user-choice billing programme covers South Africa now. If it does, Paystack could sit alongside Play Billing.

### Phase 3: ads in the app

For free users only, matching the web rule that every free surface is ad-supported. Use AdMob natively, or Google's WebView API for Ads, plus `app-ads.txt` on the site. Keep the non-personalised setting (minors, no consent flow). `showsAds()` stays the single tier rule; the shell decides the network.

### Phase 4: iOS

Needs a Mac with Xcode (or a macOS CI runner) and the Apple Developer Program.
- **Review risk 4.2 (minimum functionality).** Apple rejects apps that are just a website. Ship native value first: push reminders (the nudge emails' content), offline study, haptics, share.
- **Selling (3.1.1 / 3.1.3(b)).** A digital subscription sold in an iOS app must use Apple In-App Purchase. Access bought on the web may be honoured only if it is also offered as IAP. Decide between StoreKit IAP (a third tier writer, like phase 2) and an iOS app without the AI features.
- **Service worker on iOS.** WKWebView runs service workers only for App-Bound Domains. Add `WKAppBoundDomains` (the site, plus `challenges.cloudflare.com` for Turnstile) and `limitsNavigationsToAppBoundDomains`, then test signup.

## Owner checklist

These are the steps only you can take:
- **App ID.** Confirm `za.co.k53mentorai.app` before the first Play upload. It can never change afterwards.
- **Store name.** The app currently shows "K53 Mentor" under its icon; the listing can be longer.
- **Play.** Create the Play Console developer account (one-time fee, identity verification).
- **Apple.** Join the Apple Developer Program, when iOS starts.
- **Optional.** Allow `dl.google.com` in the Claude cloud environment so sessions can build the APK locally. CI already builds it.

## Working on it

```bash
cd mobile
npm ci            # Node 24+
npm run sync      # writes the config and copies www/ into android/ and ios/
npm run android   # opens Android Studio
```

The web side has no extra steps. `npm run test` covers the shell checks, including `tests/native-shell*.test.ts`.
