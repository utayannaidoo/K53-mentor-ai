import { appleAppSiteAssociation } from "@/lib/native/app-links";

/**
 * /.well-known/apple-app-site-association — iOS Universal Links. Off until
 * `IOS_APP_LINK_APP_ID` (`TEAMID.za.co.k53mentorai.app`) is set, which needs
 * the Apple Developer Program (docs/mobile/plan.md, phase 4); 404 until then.
 * Apple requires `application/json` with no extension and no redirect.
 */
export function GET() {
  const body = appleAppSiteAssociation(process.env.IOS_APP_LINK_APP_ID);
  if (!body) return new Response("Not found", { status: 404 });
  return Response.json(body, { headers: { "cache-control": "public, max-age=3600" } });
}
