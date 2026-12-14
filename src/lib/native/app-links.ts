/**
 * Android App Links (and, later, iOS Universal Links): the email links that
 * should open the store app instead of the phone's browser.
 *
 * A learner who signs up in the app gets a confirmation, magic-link or reset
 * email. Without App Links, tapping it opens the browser, so the session lands
 * there and the app is still signed out. With them, Android hands the URL to
 * the app, `MainActivity` loads it in the WebView, and `/auth/callback` sets
 * the session cookies in the app's own cookie jar.
 *
 * Three places have to agree, and `tests/app-links.test.ts` holds them
 * together:
 *  - this module, which serves `/.well-known/assetlinks.json`;
 *  - `mobile/capacitor.config.js` (`plugins.AppLinks`), which `MainActivity`
 *    reads as its allowlist of URLs it will load from an intent;
 *  - the `intent-filter` in `mobile/android/app/src/main/AndroidManifest.xml`,
 *    which decides which links Android offers to the app at all.
 *
 * Deliberately narrow: only `/auth/callback`. Every email link we send goes
 * through it (the reset email too, once its template uses `token_hash`; see
 * docs/ops/supabase-auth-setup.md §3). Claiming the whole site would open the
 * app for every link to it, marketing pages included.
 */

/** The Play application id. Permanent after the first upload. */
export const ANDROID_PACKAGE = "za.co.k53mentorai.app";

/** The canonical host; the app loads it and the email templates link to it. */
export const APP_LINK_HOST = "k53mentorai.co.za";

/** The paths the app claims. Exact matches, not prefixes. */
export const APP_LINK_PATHS = ["/auth/callback"] as const;

/**
 * SHA-256 of the committed debug keystore (`mobile/android/app/debug.keystore`).
 * Its password is the well-known `android`, so anyone can sign an APK with it.
 * Listing it in production's assetlinks.json would let any sideloaded app
 * using our package name verify for our links and receive the one-time tokens
 * in them, so it is dropped even if someone puts it in the env var. The
 * mobile-android workflow checks the debug APK's signer against this value.
 */
export const PUBLIC_DEBUG_KEY_SHA256 =
  "04:4C:40:82:7D:FE:0F:3E:FC:0C:42:DD:76:20:20:35:30:08:8E:86:0D:7A:47:1F:65:95:D0:51:8C:7C:C2:09";

/** 32 colon-separated uppercase hex bytes, as Play Console and keytool print them. */
const SHA256_FINGERPRINT = /^[0-9A-F]{2}(?::[0-9A-F]{2}){31}$/;

/**
 * The certificate fingerprints App Links should trust, from
 * `ANDROID_APP_LINK_SHA256` (comma-separated). Invalid entries and the public
 * debug key are dropped, never an error: a typo must not take the route down,
 * and an empty list simply means "no app is verified yet", which is the state
 * before the first Play upload.
 */
export function appLinkFingerprints(raw: string | null | undefined): string[] {
  if (!raw) return [];
  const out: string[] = [];
  for (const part of raw.split(",")) {
    const fp = part.trim().toUpperCase();
    if (!SHA256_FINGERPRINT.test(fp)) continue;
    if (fp === PUBLIC_DEBUG_KEY_SHA256) continue;
    if (!out.includes(fp)) out.push(fp);
  }
  return out;
}

export interface AssetLinkStatement {
  relation: string[];
  target: { namespace: "android_app"; package_name: string; sha256_cert_fingerprints: string[] };
}

/**
 * The body of `/.well-known/assetlinks.json`. An empty array when no valid
 * fingerprint is configured: a valid document that verifies no app, so demo
 * mode and a deploy without the variable still serve something well-formed.
 */
export function assetLinksStatements(raw: string | null | undefined): AssetLinkStatement[] {
  const fingerprints = appLinkFingerprints(raw);
  if (fingerprints.length === 0) return [];
  return [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: ANDROID_PACKAGE,
        sha256_cert_fingerprints: fingerprints,
      },
    },
  ];
}

/**
 * iOS: `TEAMID.bundle-id`, from `IOS_APP_LINK_APP_ID`. Universal Links need
 * the Apple Team ID, which doesn't exist until the Apple Developer Program is
 * joined (plan.md phase 4), and the iOS app also needs the Associated Domains
 * entitlement. Until then this returns null and the route answers 404.
 */
const IOS_APP_ID = /^[A-Z0-9]{10}\.za\.co\.k53mentorai\.app$/;

export function appleAppSiteAssociation(raw: string | null | undefined) {
  const appId = raw?.trim();
  if (!appId || !IOS_APP_ID.test(appId)) return null;
  return {
    applinks: {
      details: [
        {
          appIDs: [appId],
          components: APP_LINK_PATHS.map((path) => ({ "/": path })),
        },
      ],
    },
  };
}
