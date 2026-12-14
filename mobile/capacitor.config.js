// @ts-check
/**
 * Capacitor shell for the K53 Mentor AI Android and iOS apps.
 *
 * The app IS the live web app: the WebView loads the production site, so every
 * web deploy reaches every installed app without a store release, and study
 * progress, auth and the tutor behave exactly as on the web. The native binary
 * only has to change when it gains a native capability (Play Billing, push).
 * See docs/mobile/plan.md for the phases and the store-policy reasoning.
 *
 * Requires Node 24+ (Capacitor 9 CLI). `npm run sync` after editing this file.
 */

const fs = require("node:fs");
const path = require("node:path");

/**
 * Bump when the native binary gains a capability the web app has to detect
 * before using it (a plugin, Play Billing). Web deploys reach installed apps
 * instantly but binaries update on the user's schedule, so the web must check
 * what the binary in front of it can do. It reads this number from the user
 * agent: `K53MentorApp/<version> (<platform>)`, parsed by
 * src/lib/native/shell.ts — keep the two formats in step.
 */
const SHELL_VERSION = 2;

/**
 * Android App Links: the email links the app opens instead of the browser
 * (confirmation, magic link, password reset; all go through /auth/callback).
 * MainActivity reads this as its allowlist and loads nothing else from an
 * intent. The intent-filter in AndroidManifest.xml must list the same host and
 * paths, and src/lib/native/app-links.ts serves the matching assetlinks.json;
 * tests/app-links.test.ts checks all three. Host is the production apex even in
 * a preview build: that is the domain the emails link to and the only one the
 * manifest claims, and MainActivity ignores a link whose host isn't the one the
 * WebView loads.
 */
const APP_LINKS = {
  host: "k53mentorai.co.za",
  paths: ["/auth/callback"],
};

/**
 * The canonical host. Not `www.`: the site redirects every other host to the
 * apex (src/lib/auth/canonical-host.ts), which would cost a round trip on every
 * launch and split the cookie jar.
 */
const PRODUCTION_URL = "https://k53mentorai.co.za";

/**
 * Point a build at a Vercel preview to test web changes inside the app before
 * they ship: `K53_APP_URL=https://<preview>.vercel.app npm run sync`.
 */
const serverUrl = (process.env.K53_APP_URL || PRODUCTION_URL).trim().replace(/\/+$/, "");
if (!/^https:\/\/[^/]+$/.test(serverUrl)) {
  throw new Error(`K53_APP_URL must be an https origin with no path, got "${serverUrl}"`);
}

/** Same as the PWA manifest's start_url. */
const START_PATH = "/dashboard";

// The bundled error page (www/offline.html) runs on the app's local origin and
// has no Capacitor bridge on Android, so it cannot ask where the site lives.
// Write it here, where the URL is decided, so a preview build's "Try again"
// goes back to the preview rather than to production. The config is loaded by
// every cap command before it copies www/, so this cannot go stale.
fs.writeFileSync(
  path.join(__dirname, "www", "app-config.js"),
  `window.K53_APP_START_URL = ${JSON.stringify(serverUrl + START_PATH)};\n`,
);

/** @type {import('@capacitor/cli').CapacitorConfig} */
const config = {
  appId: "za.co.k53mentorai.app",
  appName: "K53 Mentor",
  webDir: "www",
  // Matches the manifest's background_color, so a slow first load on prepaid
  // data shows the brand cream rather than a white flash.
  backgroundColor: "#F8F5EC",
  server: {
    url: serverUrl,
    appStartPath: START_PATH,
    // Shown when the start page cannot load: no network on a first launch
    // (after that the site's own service worker serves /offline), an HTTP
    // error page, or an Android WebView older than minWebViewVersion.
    errorPath: "offline.html",
  },
  android: {
    appendUserAgent: `K53MentorApp/${SHELL_VERSION} (android)`,
    // Below this the device's WebView is years out of date, and Capacitor may
    // fall back to proxying page loads through HttpURLConnection, which drops
    // response headers and follows redirects silently, breaking sign-in.
    // Such a device gets the error page (which says to update Android System
    // WebView) rather than a half-working app.
    minWebViewVersion: 100,
  },
  ios: {
    appendUserAgent: `K53MentorApp/${SHELL_VERSION} (ios)`,
  },
  plugins: {
    // Not a Capacitor plugin: app config that MainActivity reads through
    // bridge.getConfig().getPluginConfiguration("AppLinks").
    AppLinks: APP_LINKS,
  },
};

module.exports = config;
