import { assetLinksStatements } from "@/lib/native/app-links";

/**
 * /.well-known/assetlinks.json — Android App Links verification. Android
 * fetches this from exactly https://k53mentorai.co.za/.well-known/assetlinks.json
 * when the app is installed, and only opens our email links in the app if it
 * lists the certificate the installed app was signed with. It must be
 * `application/json` and must not redirect, so the middleware matcher skips
 * `/.well-known/` (tests/middleware-matcher.test.ts).
 *
 * `ANDROID_APP_LINK_SHA256` holds the Play **app-signing** key's SHA-256 (Play
 * Console → App integrity → App signing), optionally the upload key's too,
 * comma-separated. Unset or invalid gives `[]`: valid JSON that verifies no
 * app. Vercel applies an env change only to new deployments, so redeploy after
 * setting it.
 * See src/lib/native/app-links.ts and docs/mobile/handoff.md, item 7.
 */
export function GET() {
  return Response.json(assetLinksStatements(process.env.ANDROID_APP_LINK_SHA256), {
    headers: { "cache-control": "public, max-age=3600" },
  });
}
