/**
 * The Android and iOS apps (mobile/, Capacitor) are this web app in a WebView.
 * The shell tags every request it makes by appending
 * `K53MentorApp/<version> (<platform>)` to the user agent
 * (mobile/capacitor.config.js); this module reads that tag, on the server from
 * the request header and in the browser from `navigator.userAgent`.
 *
 * Why the web needs to know: the stores' rules differ from the web's.
 *
 * - **Selling the plan.** Google Play and the App Store require their own
 *   billing for a digital subscription sold inside an app, and forbid steering
 *   the buyer to another way to pay. Paystack checkout must never open inside
 *   the shell. Until Play Billing lands (docs/mobile/plan.md, phase 2) the
 *   apps sell nothing; someone who paid on the website still gets their plan
 *   in the app, because entitlements resolve server-side from `subscriptions`
 *   whatever the client is.
 * - **Ads.** AdSense is for web pages in a browser. Serving it inside an app's
 *   WebView without Google's WebView ads integration risks the AdSense account
 *   that pays for the website, so the shell shows no AdSense at all. In-app ads
 *   are their own phase (AdMob).
 * - **Google sign-in.** Google refuses OAuth inside embedded WebViews
 *   (`disallowed_useragent`). Email sign-in works; Google needs the system
 *   browser and a deep link back, which is its own phase.
 *
 * The tag is client-supplied, so it is never a security boundary: anyone can
 * send it or strip it. It decides what the shell *offers*, which is a policy
 * matter, never what anyone is *entitled to*.
 */

export type ShellPlatform = "android" | "ios";

export interface NativeShell {
  platform: ShellPlatform;
  /**
   * The binary's capability version (SHELL_VERSION in mobile/capacitor.config.js).
   * Web deploys reach installed apps at once; binaries update when the user
   * updates. Gate any feature that needs native code on this number.
   *
   * 1: the shell. 2: Android opens `/auth/callback` email links in the app
   * (App Links, src/lib/native/app-links.ts). A v1 binary still opens them in
   * the browser, so nothing on the web may assume the email lands in the app.
   */
  version: number;
}

const SHELL_TAG = /\bK53MentorApp\/(\d{1,6}) \((android|ios)\)/;

export function parseNativeShell(userAgent: string | null | undefined): NativeShell | null {
  if (!userAgent) return null;
  const match = SHELL_TAG.exec(userAgent);
  if (!match) return null;
  return { platform: match[2] as ShellPlatform, version: Number(match[1]) };
}

/** The shell a request came from, read from its user agent. */
export function nativeShellOfRequest(req: Request): NativeShell | null {
  return parseNativeShell(req.headers.get("user-agent"));
}

/**
 * The shell this browser is running in, read live. Null on the server.
 *
 * For effects and event handlers. Rendering should use `useNativeShell()`,
 * which agrees with the server during hydration; an effect that runs once on
 * mount must call this instead, because during hydration the hook still
 * answers with the server's "not in the app".
 */
export function currentNativeShell(): NativeShell | null {
  if (typeof navigator === "undefined") return null;
  return parseNativeShell(navigator.userAgent);
}

/** Paystack checkout may start here: the website, never a store app. */
export function canCheckoutWithPaystack(shell: NativeShell | null): boolean {
  return shell === null;
}

/** AdSense may load here: the website, never a store app. */
export function servesWebAds(shell: NativeShell | null): boolean {
  return shell === null;
}

/** Google sign-in works here: a browser, not an embedded WebView. */
export function offersGoogleSignIn(shell: NativeShell | null): boolean {
  return shell === null;
}

/** The error code a Paystack route answers a store app with. */
export const STORE_APP_CHECKOUT_ERROR = "store_app";

/**
 * For every route that opens a Paystack page (checkout, card update, school
 * checkout): the refusal for a request from a store app, or null to carry on.
 * The app hides those buttons; this catches one that slips through. Call it
 * before any demo branch, so a store app can never reach a local unlock.
 */
export function refuseInStoreApp(req: Request): Response | null {
  if (canCheckoutWithPaystack(nativeShellOfRequest(req))) return null;
  return Response.json(
    { error: STORE_APP_CHECKOUT_ERROR, message: "Payments aren't available in the app." },
    { status: 403 },
  );
}
