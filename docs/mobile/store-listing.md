# Google Play store listing

Handoff item 8. Work through this top to bottom in Play Console. Last checked against the code on 15 December 2026.

- **What's here:** the listing text, the graphics, the Data safety answers, the App content declarations, and the policy gaps that will block review.
- **Every number in the copy** comes from the content bank. `tests/store-listing.test.ts` re-checks each one, along with every character limit.
- **Every Data safety answer** cites the code that shows it.
- **"Confirm in Play Console"** marks anything Play's own screens are the authority on: exact limits, questionnaire wording, the languages on offer. Play changes these, and this doc was written without access to Play's pages.

> **Before you submit for review,** the two blocking gaps in [Policy gaps](#policy-gaps) (web prices in the app, and no way to report AI output) must be live. Both are fixed on branch `claude/mobile-play-blockers` (handoff items 8.1 and 8.2): merge it, deploy, and apply migration `0048_ai_content_reports.sql` in production.

## 1. Main store listing

**Play Console → Grow users → Store presence → Main store listing.**

### Languages

- Make the default language **English (United Kingdom) – en-GB**. South African English spelling ("licence", "practise") matches en-GB.
- Add **English – en-ZA** as well if Play offers it; confirm in Play Console. If it isn't offered, en-GB alone is fine.
- The text below works for both.

### App name

<!-- play-field: app-name, max 30 -->
```text
K53 Mentor AI: Licence Prep
```
Characters: 27 / 30

The launcher label stays "K53 Mentor" (`mobile/android/app/src/main/res/values/strings.xml`). Only the store name is longer.

### Short description

<!-- play-field: short-description, max 80 -->
```text
Practise for the South African K53 learner's and driver's licence tests.
```
Characters: 72 / 80

### Full description

<!-- play-field: full-description, max 4000 -->
```text
K53 Mentor AI helps you prepare for the South African K53 learner's licence test and driver's licence test, on your phone.

WHAT YOU CAN STUDY
- More than 1,200 practice questions for each licence code, covering road signs, rules of the road and vehicle controls. Every question explains its answer.
- More than 800 flashcards. Spaced repetition brings back the cards you find hard sooner, and the ones you know later.
- Mock tests in the 64-question format of the learner's licence test, marked section by section, because the real test needs a pass in every section.
- A library of more than 400 road signs and road markings, which you can search by name, shape and colour.
- More than 50 road scenarios that ask what you would do next.
- Driver's licence preparation: step-by-step guides to the yard test manoeuvres, such as parallel parking, alley docking, the three-point turn and the incline start.
- A daily study plan and a readiness estimate, based on your own answers. Readiness is an estimate to study towards, not a prediction of your test result.

LICENCE CODES
Cars (Code 08 / B), motorcycles (Code A and A1) and heavy vehicles (Code 10 and 14), with the matching learner's licence codes 1, 2 and 3. Choose your code when you start and change it at any time. Questions, flashcards and mock tests follow the code you pick.

FREE TO STUDY
Every question, flashcard, scenario, mock test and yard-test guide is free in the app, with no daily limit. A free account saves your progress, so you can carry on from another device.

AI TUTOR
Accounts that already include the AI tutor can use it in the app to have a question explained, or to identify a road sign from a photo. AI answers can be wrong, so check anything surprising against the official K53 manual.

WHERE THE CONTENT COMES FROM
Questions are written for this app from official South African sources: the National Road Traffic Act and its Regulations, the Department of Transport's manual of road traffic signs, and the published K53 test procedure. Each fact is recorded with its source.

NOT A GOVERNMENT APP
K53 Mentor AI is an independent study app. It is not affiliated with or endorsed by the Department of Transport, the Road Traffic Management Corporation (RTMC) or any driving licence testing centre (DLTC). It cannot book a test or show a test result; contact your DLTC for those. Using the app does not guarantee that you will pass.

Privacy policy: https://k53mentorai.co.za/privacy
```
Characters: 2464 / 4000

Play's counter may count line breaks differently from the test. The test counts each line break as one character and still has 1,500 to spare. Confirm in Play Console.

#### Where each claim comes from

Run `node scripts/content-stats.mjs` for the current numbers. They were taken on 15 December 2026.

| Claim in the copy | Source | Value on 15 Dec 2026 |
|---|---|---|
| More than 1,200 practice questions for each licence code | `forCode(QUESTIONS, code)` in `src/lib/content/vehicle.ts` | Code 08: 1,249; A: 1,296; 14: 1,296. The bank holds 1,355 across all codes. |
| More than 800 flashcards | `forCode(FLASHCARDS, code)` | 846 / 914 / 910 |
| More than 50 road scenarios | `forCode(SCENARIOS, code)` | 52 / 58 / 57 |
| More than 400 road signs and road markings | `SIGNS` in `src/lib/content/signs.ts`, which the in-app library shows (`src/components/study/sign-library.tsx:31`) | 439. Only 151 are `VERIFIED_SIGNS`; those are the public web pages. Don't quote 439 for the website. |
| Search by name, shape and colour | The shape and colour filters in the in-app sign library | (screenshot 04) |
| 64-question format, a pass in every section | `EXAM_FORMAT` in `src/lib/constants.ts` | 64 questions; pass marks 6 / 23 / 22 |
| Every question explains its answer | `Question.explanation: string` is required (`src/types/index.ts:84`) | |
| Yard-test guides (parallel parking, alley docking, three-point turn, incline start) | `src/lib/content/driver-modules.ts` | |
| Free, no daily limit | `FULL_STUDY` and the `free` plan in `src/lib/billing/plans.ts:102-127` | `"unlimited"` for every study limit; `licencePrep: true` |
| Codes 08, A/A1, 10/14 | Onboarding options (`src/components/onboarding/onboarding-wizard.tsx:209-211`), `src/lib/content/vehicle.ts` | |
| Learner's codes 1, 2 and 3 | `src/app/guides/how-the-k53-learners-test-works/page.tsx:22` | |
| Official sources, each fact recorded with its source | `/about` and `/sources`; `docs/content/facts/*.md` | |

#### Rules this copy keeps, and why

- **No web prices, no Paystack, no "subscribe on our website".** These are Play's Payments policy: an app can't steer a user to pay outside Google Play Billing. The app can't sell a plan until phase 2 (handoff item 10). So the copy says only that accounts which *already* include the tutor can use it, which is true: entitlements resolve server-side whatever the client is (`src/lib/billing/entitlements.server.ts`). It doesn't say where a plan is bought. Keep it that way in every language and in "What's new" text.
- **No "best", "#1", pass rates, testimonials or emoji.** These are Play's metadata policy. The test rejects them.
- **The not-government disclaimer.** This is for Play's Misrepresentation policy, which covers apps that could be mistaken for an official one. The paragraph above covers it. The site already says the same thing in five places:
  - the footer on every public page (`src/components/landing/footer.tsx:127`, RTMC only);
  - `/about` (`src/app/about/page.tsx:173-174`: RTMC, Department of Transport, DLTCs);
  - `/terms` §2 (`src/app/terms/page.tsx:32-33`);
  - `/contact` (`src/app/contact/page.tsx`, "What we can't help with");
  - the FAQ (`src/components/landing/faq.tsx:27`).

  **Inside the app**, no screen says it: the app shell has no footer. See [gap 5](#policy-gaps).

### Graphics

All of these are in `mobile/store/`.

| Asset | File | Play's rule (confirm in Play Console) | Ours |
|---|---|---|---|
| App icon | `play-icon-512.png` | 512×512, 32-bit PNG | Already made by `mobile/scripts/gen-native-assets.mjs` |
| Feature graphic | `feature-graphic-1024x500.png` | 1024×500, JPEG or 24-bit PNG with no alpha | 1024×500, RGB PNG |
| Phone screenshots | `screenshots/01-…png` to `07-…png` | 2–8 shots. Each side at least 320px and at most 3,840px; the longest side at most twice the shortest. JPEG or 24-bit PNG with no alpha. At least 1080px on the short side to be eligible for promotion. | 1080×2160 (exactly 2:1), RGB PNG |

Upload the screenshots in this order:

1. `01-dashboard.png`: the Today screen with readiness, a streak and the trend.
2. `02-practice-feedback.png`: a practice question answered, with its explanation.
3. `03-flashcard.png`: a flashcard, revealed, with the spaced-repetition buttons.
4. `04-road-signs.png`: the sign library and its filters.
5. `05-mock-result.png`: a full 64-question mock, passed, with the coach's recap.
6. `06-yard-test.png`: Driver's licence prep: the eye test and the yard-test guides.
7. `07-dashboard-dark.png`: the dashboard in dark mode.

**How they were made.**
- `mobile/scripts/store-screenshots.mjs` drives a local production build in demo mode with the store app's user agent (`K53MentorApp/2 (android)`). So they show what the app shows: no ads, no Google sign-in, and `web-only` prices hidden.
- Progress was made through the UI: a sign-up, onboarding, 36 practice answers, a flashcard review and a full mock. Then localStorage spread it over nine days.
- `mobile/scripts/store-feature-graphic.mjs` draws the feature graphic.

**No tutor screenshot,** on purpose.
- A production build without Supabase refuses AI (`src/lib/billing/entitlements.server.ts:76`, a 503), so a local tutor shot would show an error.
- A free account in the app sees the upgrade card, which shows a web price (gap 1).
- If you want one, take it on a phone with a paid account after gap 1 is fixed. Never stage an answer.

**Regenerate after UI changes:**
```bash
npm run build && PORT=3210 npm start                  # terminal 1, at the repo root, no .env
node mobile/scripts/store-screenshots.mjs --dark      # terminal 2: writes mobile/store/screenshots/, checks Play's rules
node mobile/scripts/store-feature-graphic.mjs         # uses 01-dashboard.png and the build's fonts
```
- Needs Node 22+ and Playwright with Chromium. The cloud sessions have it; elsewhere, run `npm i -g playwright && npx playwright install chromium`.
- The run takes about four minutes, and exits non-zero if a shot breaks Play's size rules.
- Look at every image before you upload it.

### Category, tags and contact details

| Field | Value |
|---|---|
| App or game | App |
| Category | **Education**. Confirm in Play Console; "Auto & Vehicles" is the alternative, but the app teaches rather than serves drivers. |
| Tags | Pick up to five of Play's offered tags that fit, for example "Driving test" or "Test preparation", if offered. Play's tag list changes; confirm in Play Console. |
| Contact email (required, public) | `<CONTACT_EMAIL>`. Use the support inbox the site already shows (`SUPPORT_EMAIL` in `src/lib/constants.ts`). Never use a personal address: Play shows it to everyone. |
| Website | `https://k53mentorai.co.za` |
| Phone | Leave it empty. |
| Privacy policy URL | `https://k53mentorai.co.za/privacy`. The [§2.4](#24-where-privacy-and-this-form-disagree) fixes are on `claude/mobile-play-blockers`; deploy them first. |

## 2. Data safety

**Play Console → Policy → App content → Data safety.**

The app is the website in a WebView (`mobile/capacitor.config.js`, `server.url`), so everything the website does for a signed-in learner, the app does too. The exceptions are what `src/lib/native/shell.ts` switches off:

- **Paystack never opens in the app.** `canCheckoutWithPaystack(shell)` is false. Every Paystack route calls `refuseInStoreApp(req)` and answers 403 (`src/app/api/checkout`, `src/app/api/billing/update-card`, `src/app/api/schools/checkout`), and the billing page hides every buy, card and resume button. No card details are ever entered in the app.
- **AdSense never loads in the app.** `servesWebAds(shell)` is false. `AdUnit` renders nothing and never requests the script, even during hydration (`tests/native-shell-ads.test.ts`).
- **Google sign-in is not offered.** `offersGoogleSignIn(shell)` is false, so the app has email sign-in only.
- **The only Android permission is `INTERNET`** (`mobile/android/app/src/main/AndroidManifest.xml:60`). There's no camera, location, contacts or advertising-ID permission. The sign scanner uses a file input (`src/components/study/sign-scanner.tsx:142`), so Android's own picker or camera app supplies the photo.

### 2.1 Overview questions

| Question | Answer | Evidence |
|---|---|---|
| Does your app collect or share any of the required user data types? | **Yes** | below |
| Is all of the user data collected by your app encrypted in transit? | **Yes** | The app loads only `https://k53mentorai.co.za` (`capacitor.config.js` rejects any non-https `server.url`). Supabase, PostHog (`https://eu.i.posthog.com`, `src/lib/analytics.ts`), Vercel, Cloudflare Turnstile and the AI providers are all reached over HTTPS. |
| Which account creation methods does your app support? | **Username and password** (email and password). Confirm the option wording in Play Console. | `src/components/auth/auth-form.tsx`. No Google sign-in in the app. |
| Delete account URL | **`https://k53mentorai.co.za/delete-account`** | That page is being built in a separate session (`claude/mobile-account-deletion`). It must be live before you submit this form. |
| Can users request that some or all of their data is deleted? | **Yes** | **In the app:** Account → Delete account (`src/app/(app)/account/page.tsx:361`) calls `POST /api/account/delete` (`src/app/api/account/delete/route.ts`). It reauthenticates, cancels any live subscription, then deletes the auth user; every user table cascades. **On the web:** the URL above, and email via `/contact`. Study progress alone can be reset from Account → Reset all progress. |

### 2.2 Data types

Read "Shared" in Play's sense: data sent to a third party. Play exempts service providers that process data on your behalf.
- **AI providers: declared as shared.** The tutor and sign scanner messages go to DeepSeek, Anthropic and OpenAI, and DeepSeek is outside the providers the privacy policy treats as ordinary processors. That's the conservative reading.
- **Supabase, Vercel, PostHog, Resend, Upstash and Cloudflare are service providers,** so they're "collected, not shared". Confirm both readings against Play's current definitions in the form's help text.

"Ephemeral" means processed in memory to answer a request and not kept.

| Play data type | Collected | Shared | Required or optional | Purposes | Evidence (what, where) |
|---|---|---|---|---|---|
| **Personal info → Name** | Yes | No | **Optional**: the signup name field has no `required` (`auth-form.tsx:517`) | App functionality, Account management | Stored in `profiles.full_name` (`supabase/migrations/0001_init.sql:76, :316`); shown on the dashboard and in emails |
| **Personal info → Email address** | Yes | No | Required | Account management, App functionality, Developer communications | Supabase Auth plus `profiles.email`. Resend sends auth, reminder and billing email to it (`src/lib/notify/email.ts:42-67`). The account has a one-click unsubscribe (`/api/unsubscribe`). |
| **Personal info → User IDs** | Yes | No | Required | Account management, Analytics, Fraud prevention, security and compliance | The Supabase user UUID. Sent to PostHog as the person ID (`identify(userId)`, `src/hooks/use-study-store.tsx:313`). Keys Upstash's per-user AI caps (`limitUserDaily`, `src/lib/ai/rate-limit.ts:292-299`). |
| **Personal info → Phone number** | Yes | No | Optional: only someone who uses K53 Mentor for Schools and enters it | App functionality | `schools.phone`, `school_members.phone` and the learner roster (`supabase/migrations/0035_school_workspaces.sql:38, :57`). `/schools` is reachable in the app. |
| **Location → Approximate location** | Yes | No | Required (automatic) | Analytics | No location API is used. PostHog's GeoIP and Vercel Web Analytics derive country and region from the IP address of each request. The code doesn't disable either. PostHog's "Discard client IP data" is on (checked 2026-12-16), so PostHog stores no IP address, but Vercel Web Analytics still derives the country, so the answer is Yes either way. |
| **Financial info → Purchase history** | Yes | No | Optional: only accounts that paid on the website | App functionality, Account management | The app's billing page shows the plan, its status and its refund state, and can cancel it (`src/app/(app)/account/billing/page.tsx`, `subscriptions` table). Nothing is bought in the app. Declaring this is the conservative reading; confirm. |
| **Financial info → User payment info** | **No** | No | n/a | n/a | Paystack never opens in the app (above). |
| **Messages → Other in-app messages** | Yes | **Yes**: DeepSeek, Anthropic, OpenAI | Optional: only accounts with the tutor, or that report an AI reply | App functionality; Fraud prevention, security and compliance (the reports) | **Tutor messages:** each one, plus a short study-context summary, goes to `/api/tutor`, then to the provider cascade (`src/lib/ai/provider.ts`). The server stores no tutor message text (no route writes `tutor_conversations`); history is kept on the device (`tutorThreads`, `src/lib/store/local-store.ts:83, :246`). The coach's recap (`/api/coach`) sends study stats, not messages. No name, email or account ID is sent to a provider (`completeCoachText` and the tutor route send prompt text only). **Reports of AI replies: stored.** When a learner taps Report on a tutor, scanner or coach reply, `POST /api/ai-report` stores the reply, their question, the reason and their optional note with their account ID in `ai_content_reports` (migration 0048), and emails it to support through Resend. Kept until the account is deleted (`on delete cascade`); never sent to an AI provider. So answer **"No"** to "Is this data processed ephemerally?" for this type. |
| **Photos and videos → Photos** | Yes | **Yes**: Anthropic, OpenAI (never DeepSeek) | Optional, paid only | App functionality | Sign scanner (`/api/vision`) and tutor attachments. Image paths call `chooseProvider("image")`, which skips DeepSeek (`src/lib/ai/provider.ts:247`, `src/app/api/vision/route.ts:107`). Processed ephemerally; not stored. |
| **App activity → App interactions** | Yes | No | Required (automatic) | Analytics, App functionality, Personalization | **PostHog:** page views and 36 named events (`AnalyticsEvent`, `src/lib/analytics.ts:183-240`), with autocapture off (`analytics.ts:58`) and session replay off (`disable_session_recording: true`, `analytics.ts:63`), so no screen is recorded. **Supabase:** study progress (question attempts, flashcard reviews, scenario and mock results, sessions, streaks, readiness), mirrored from the device so it follows the account (`question_attempts`, `mock_exam_attempts` and others; `src/lib/store/account-hydrate.ts`). |
| **App activity → Other user-generated content** | Yes | No | Required at onboarding | App functionality, Personalization | Onboarding answers: licence goal, vehicle code, test dates and weak areas (`profiles`, `src/lib/supabase/account.ts`). Driving-school roster notes are entered by schools. |
| **App info and performance → Crash logs** | Yes | No | Required (automatic) | Analytics | Uncaught errors go to `/api/log`, a server log line (`src/app/api/log/route.ts`), and to PostHog error tracking (`captureException`, `src/lib/report-error.ts:30`). Both carry the message, stack and path. |
| **App info and performance → Diagnostics** | Yes | No | Required (automatic) | Analytics | Vercel Speed Insights: web-vitals timings, page path and device class (`<SpeedInsights />`, `src/app/layout.tsx:206`). |
| **Device or other IDs** | Yes | No | Required (automatic) | Analytics, Fraud prevention, security and compliance | PostHog's anonymous ID in localStorage (`persistence: "localStorage"`, `analytics.ts:64`). Cloudflare Turnstile's device signals at signup and password reset (`src/lib/auth/captcha.ts:12`, `auth-form.tsx:544`). |
| Web browsing history; Contacts; Calendar; Audio; Files and docs; Health and fitness; Precise location; Installed apps; In-app search history; SMS | **No** | | | | Nothing in the code collects these. The eye test (`/eye-test`) runs entirely on the device and sends no result (`src/components/vision/tumbling-e-test.tsx`). Sign-library search is local. |

**Not collected from the app, though the privacy policy names it:**
- **Paystack** (card details): web only.
- **AdSense** (IP, cookies): web only.
- **Plan-email leads** (`plan_leads`): the email form on the public diagnostic page, not shown in the app.

**IP address.** Vercel, Upstash and Supabase all see it. Play has no "IP address" type: it's covered by Approximate location and by fraud prevention. Upstash keys per-IP rate limits on it (`clientIp`, `rate-limit.ts:267`, used by `limitTutor(ip)` at `:608` and the other route limits).

**Driving-school link.**
- A learner can link their account to a driving school with a code.
- After they consent, the school sees a readiness number and per-category strength (`supabase/migrations/0043_school_learner_link.sql`).
- The learner starts and consents to that transfer, which Play exempts from "shared". Confirm in Play Console. The privacy policy doesn't mention it (§2.4).

### 2.3 Security practices section

| Question | Answer |
|---|---|
| Data encrypted in transit | Yes (above) |
| Users can request deletion | Yes (above) |
| Committed to Play's Families policy | No. Not a Families app; see target audience. |
| Independent security review | No. Don't claim one. |

### 2.4 Where `/privacy` and this form disagree

Play compares the form with the privacy policy, and a mismatch is a common rejection reason. Each row below is a place where `/privacy` (`src/app/privacy/page.tsx`) and the code differed. **Fixed on `claude/mobile-play-blockers`** (handoff item [8.3](./handoff.md)), except P9, which lands with PR #144 (`claude/mobile-account-deletion`): that PR adds the `/delete-account` link to the rights section. Each fix was re-checked against the code first, and `tests/privacy-and-help-copy.test.ts` pins it. `/privacy` also now says that reports of AI replies are kept (8.2).

| # | `/privacy` says | The code does | Fix |
|---|---|---|---|
| P1 | Vercel is "hosting" only (`privacy/page.tsx:144`). | Vercel Web Analytics and Speed Insights run on every page, in the app too (`layout.tsx:205-206`). | Name both, and say what they collect: page views, country, device class and performance timings. |
| P2 | Cloudflare isn't listed. | Turnstile runs at signup, password reset and resend-confirmation (`src/lib/auth/captcha.ts`). | Add Cloudflare Turnstile: a bot check that receives the IP and browser signals. |
| P3 | Upstash "holds a counter keyed to your account ID" (`:171`). | It also keys per-IP limits on every AI, auth, log and content route (`rate-limit.ts:267`, `:608`). | Say "keyed to your account ID or your IP address". |
| P4 | PostHog "stores an identifier… records the pages you open and a short list of named actions" (`:85`). | It's also linked to the account ID after sign-in (`use-study-store.tsx:313`). It also receives error reports (`report-error.ts:30`) and first-touch campaign tags (`analytics.ts`). It derives location from the IP unless that's turned off in PostHog. | Add all three. |
| P5 | Adverts are "shown inside the app" (`:98`). | The Android app shows none (`servesWebAds`). | Add: "The Android app shows no adverts." Change it again in phase 3. |
| P6 | Payments are processed by Paystack (`:59`). | The Android app takes no payments. | Add: "Nothing can be bought in the Android app." |
| P7 | "Where your data lives" implies all study data syncs. | Tutor conversations stay on the device; the server keeps no message text. | Say so. It's a privacy point in our favour. |
| P8 | The driving-school link isn't mentioned. | It shares a readiness summary with a school on the learner's consent (0043). | Add a short paragraph. |
| P9 | Deletion is "from your account page", plus `/contact`. | It will also be at `/delete-account` (the other session). | Link it once it's live. |
| P10 | Says nothing about the Android app. | The app is the same service. | One line: "This policy covers the website and the K53 Mentor Android app." Play reviewers look for the app's name in the policy. |

The policy already matches on: no data sold; AI receives no name or email; photos are never sent to DeepSeek and not stored; the transfer to China is named; 16 and older; deletion and POPIA rights.

## 3. App content declarations

**Play Console → Policy → App content.** Questions are paraphrased; confirm the exact wording in Play Console.

### Ads

**"Does your app contain ads?" No.**
- `servesWebAds` is false in the shell, and no AdMob SDK is in `mobile/`.
- Phase 3 (handoff item 11) would change this to Yes. When that ships, update this declaration, Data safety (advertising purposes, Device or other IDs), the target-audience consequences below, and `app-ads.txt`.
- **Known copy gap:** the Free card on Account → Billing lists "Shows ads" in the app. A reviewer could read that as contradicting "No ads". It's low risk, but fixing it is cheap (handoff "Learned the hard way").

### Advertising ID

**"Does your app use advertising ID?" No.** There's no `AD_ID` permission and no ads SDK.

### App access

**"All or some functionality is restricted": yes.** The app opens at `/dashboard`, which needs a sign-in.

Create these accounts on **production** before you submit. Put their credentials **only** in Play Console's App access form. Never put them in the repo, an issue or a chat.

1. **Reviewer, Free.**
   - A new email address you control, for example a `+playreview` alias of the support inbox.
   - Sign up in the app or on the site, confirm the email, and finish onboarding (any code).
   - Answer a few questions, so the dashboard isn't empty.
2. **Reviewer, with the AI tutor.**
   - Reviewers check AI features under the AI-generated content policy, so they need an account where the tutor answers.
   - Give it a plan by the normal path: buy one on the **website** with that account. Paystack's webhook is the only paid-tier writer (CLAUDE.md rule 2), so don't hand-edit `subscriptions`.
   - Cancel the renewal from Account → Billing afterwards, so it lapses at the period end. Renew it before each review that needs the tutor.

**Instructions for the reviewer** (paste into the form):
> Sign in with email and password; Google sign-in is not offered in the app. Account 1 is a free account: every question, flashcard, mock test and yard-test guide is available. Account 2 includes the AI tutor (Tutor tab) and the road-sign photo scanner (Study → Sign scanner). Plans cannot be bought in the app.

- **Turnstile** runs only at signup and password reset, so reviewers signing in aren't challenged.
- **Email confirmation** happens before you hand the accounts over.

### Content rating (IARC questionnaire)

- **Category:** "Reference, news or educational", or the closest equivalent; confirm in Play Console. It isn't a game.
- **Violence, sexual content, language, horror, gambling:** No. It's a driving-theory app. Hazard scenarios describe traffic situations in text, with no gore.
- **Drugs, alcohol or tobacco:** the question bank covers the legal blood-alcohol limits and the law on drink-driving, as factual road rules, with no depiction or encouragement. Answer "No" if the question asks about depiction or promotion. If it asks about any reference, answer yes with "educational / informational" and expect no change in rating. Confirm the wording.
- **Users can interact or exchange content with each other:** No. There's no chat between users. The AI tutor is not user-to-user. If the questionnaire asks separately about AI-generated content, answer **Yes** (the tutor generates text).
- **Shares the user's location with other users:** No.
- **Digital purchases:** No. Nothing can be bought in the app.
- **Unrestricted internet or web browsing:** No. The WebView loads only the app's own site. Other links open in the system browser (Capacitor's default for other origins).
- **Expected rating:** Everyone / PEGI 3 / the equivalent. If the alcohol question raises it, PEGI 12 or "Teen" is still fine for a 16+ audience.

### Target audience and content

Learners can sit the learner's test at **16** (Code 1, motorcycles up to 125 cm³) and **17** (Code 2). See `src/app/guides/how-the-k53-learners-test-works/page.tsx:22`. The privacy policy says the service is for people **16 and older** (`privacy/page.tsx`, "Children").

**Recommendation: select "16–17" and "18 and over" only.** Confirm the exact bands in Play Console.

What picking an under-18 band means:
- **It's not a Families app.** Families policy, and Designed for Families, apply when the audience includes children under 13. Don't tick 13–15 or below. A 15-year-old can't hold a learner's licence, and ticking it would pull in requirements the app doesn't meet (Families-certified SDKs only; no PostHog without review).
- **Play treats 16–17 users as minors.** Expect a closer look at the listing and the data practices. The app passes the obvious checks: no ads, no user-to-user chat, no location, and a policy that names 16+.
- **Ads, later.** When phase 3 adds ads, any request that may reach a minor must be non-personalised and tagged for users under the age of consent (AdMob's `tag_for_under_age_of_consent`, or the equivalent). `plan.md` already plans non-personalised ads only.
- **AI.** Play's AI policy expects in-app reporting (gap 2) and filters on output. That matters more with minors in the audience.
- **The alternative, 18+ only,** would cut out real users and contradict the copy (learner's Code 1 at 16). Don't.

"Does the store listing unintentionally appeal to children?" **No.** The copy and graphics are plain, with no cartoons. The Navi mascot shows in the app but not in the listing graphics.

### The rest

| Declaration | Answer | Why |
|---|---|---|
| Government apps | **No** | Independent; see the disclaimer. Don't use "official" in the name or the graphics. |
| Financial features | **None** | No banking, loans, crypto, payments or trading. Paid plans are a digital subscription bought on the web, not a financial feature. |
| Health apps | **No health features**; confirm | The eye test is a screening exercise to get ready for the DLTC's own check. It's labelled "not a medical result… see an optometrist" (`tumbling-e-test.tsx:852-854`) and stores nothing. If Play's health list has a vision or "medical device" item, re-read it: it's for diagnosis, which this isn't. |
| News app | No | |
| COVID-19 contact tracing or status | No | |
| Data safety | §2 | |
| Privacy policy | `https://k53mentorai.co.za/privacy` | §2.4 fixed on `claude/mobile-play-blockers`; P9 with #144 |
| Account deletion | In the app, plus `https://k53mentorai.co.za/delete-account` | The other session's page |
| Generative AI (if Play asks in App content) | Yes: a text tutor and an image-recognition sign scanner; paid accounts only. Every reply has an in-app Report action. | Gap 2, fixed on `claude/mobile-play-blockers` |
| Permissions | `INTERNET` only, so nothing to declare | Manifest |

## Policy gaps

Checked against the code on 15 December 2026. Each real gap is a numbered sub-item of item 8 in [`handoff.md`](./handoff.md) (section B), with a proposed design. No product code was changed in that session. **Gaps 1, 2, 4, 5 and 8 are fixed on `claude/mobile-play-blockers`** (see handoff 8.1–8.4 for what was built); they count once that branch is deployed and migration 0048 is applied.

| # | Gap | Severity | Evidence | Handoff |
|---|---|---|---|---|
| 1 | **A web price and buy buttons inside the app.** The shared `Paywall` prints "From R{price}/month — less than one failed test booking. Compare plans" with an "Unlock with Premium" button. It shows to every free user who opens the Tutor tab or the sign scanner in the app (seen in the app user agent at 360px). The school settings plan picker shows school plan prices and "Choose" buttons. #142 hid prices on marketing pages, but these are in the signed-in app. | **Blocks review** (Payments: no prices or purchase steering for things sold outside Play Billing) | `src/components/app/paywall.tsx:92-101`; used in `tutor-chat.tsx:599-606`, `sign-scanner.tsx:63`, `flashcard-deck.tsx:151`, `mock-exam.tsx:539`, `question-practice.tsx:213`, `scenario-player.tsx:118`, `module-cook-mode.tsx:29`; `src/components/schools/plan-picker.tsx:84` | 8.1 · **fixed** |
| 2 | **No way to report AI output in the app.** The tutor, the sign scanner and the coach's recap generate content. The only control is a caption, "AI answers can be wrong — check…" (`tutor-chat.tsx:781`). "Report this question" exists for bank questions, but it's a `mailto:` link, which leaves the app, and it isn't on AI replies. Play's AI-generated content policy requires users to be able to report or flag offensive AI output without leaving the app. | **Blocks review** | `src/components/tutor/tutor-chat.tsx`, `src/components/study/sign-scanner.tsx`, and the `/api/coach` surfaces `src/components/dashboard/coach-plan.tsx`, `src/components/study/session-recap.tsx` and `src/components/study/second-opinion.tsx`; `src/components/study/question-feedback-link.tsx` (`mailto:`) | 8.2 · **fixed** |
| 3 | **Account deletion.** In-app deletion exists and isn't blocked in the app (Account → Delete account, `/api/account/delete`). Play also needs a web URL; `/delete-account` is in progress in another session. | Blocks the form until that page is live | `src/app/(app)/account/page.tsx:361`; branch `claude/mobile-account-deletion` | (that session) |
| 4 | **The privacy policy disagrees with the code** in ten places (§2.4). | **Likely rejection** if it isn't fixed (Play compares the two) | §2.4 | 8.3 · **fixed** |
| 5 | **No privacy-policy link or not-affiliated line on any app screen.** The app shell has no footer. The privacy policy is reachable only through Account → "More ways to reach us" → `/contact` → `/privacy`, or the signup form's small print. Play's User Data policy wants the policy reachable in the app; the government-impersonation guidance wants the disclaimer visible to users. | Medium | `src/app/(app)/account/page.tsx:314-336`; `src/components/auth/auth-form.tsx:608` | 8.4 · **fixed** |
| 6 | **"Shows ads" on the Free card** in the app, against "Ads: No". | Low (accepted earlier) | handoff "Learned the hard way" | (known) |
| 7 | **PostHog session replay isn't turned off in code.** If it's on in the PostHog project, the app records screens, which the form doesn't declare. | It was on and recording. **Fixed 2026-12-16:** off in the PostHog project, and `analytics.ts` sets `disable_session_recording: true` | `src/lib/analytics.ts:63` | done |
| 8 | **Stale tour copy.** The dashboard tour says Free yard-test lessons "stay locked… the cards take you to the plan that unlocks them". Free has `licencePrep: true`, and the listing says the guides are free. A reviewer following the tour sees a contradiction. | Low | `src/components/onboarding/tutor-navigator.tsx:41`; `plans.ts:125` | 8.1 (same pass) · **fixed** |

**Checked and fine:**
- Paystack, AdSense and Google sign-in stay out of the app (`shell.ts` and its tests).
- The only permission is `INTERNET`.
- The app has no user-to-user chat.
- The billing page in the app sells nothing.
- The `/pricing` and `/` redirects work.
- Mock exams and the eye test make no pass promise: readiness is labelled an estimate, and the eye test is labelled a screening exercise.
