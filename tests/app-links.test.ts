import { afterEach, describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  ANDROID_PACKAGE,
  APP_LINK_HOST,
  APP_LINK_PATHS,
  PUBLIC_DEBUG_KEY_SHA256,
  appLinkFingerprints,
} from "@/lib/native/app-links";
import { GET as assetLinks } from "@/app/.well-known/assetlinks.json/route";
import { GET as appleAssociation } from "@/app/.well-known/apple-app-site-association/route";

/**
 * Email links open the store app through Android App Links (handoff item 7).
 * Android only verifies the app if assetlinks.json lists the certificate it was
 * signed with, and the app only loads links its allowlist names. These tests
 * pin the route's output for every state of the env var and keep the web, the
 * Capacitor config, the manifest and MainActivity agreeing on host and paths.
 */

const PLAY = "AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99";
const UPLOAD = "12:34:56:78:9A:BC:DE:F0:12:34:56:78:9A:BC:DE:F0:12:34:56:78:9A:BC:DE:F0:12:34:56:78:9A:BC:DE:F0";

afterEach(() => vi.unstubAllEnvs());

async function served(env: string | undefined) {
  if (env === undefined) vi.stubEnv("ANDROID_APP_LINK_SHA256", undefined as unknown as string);
  else vi.stubEnv("ANDROID_APP_LINK_SHA256", env);
  const res = assetLinks();
  return { res, body: await res.json() };
}

describe("/.well-known/assetlinks.json", () => {
  it("serves an empty list, as JSON with a 200, when the variable is unset", async () => {
    const { res, body } = await served(undefined);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toMatch(/^application\/json/);
    expect(body).toEqual([]);
    expect((await served("")).body).toEqual([]);
  });

  it("lists the configured fingerprints for the app's package", async () => {
    const { res, body } = await served(`${PLAY}, ${UPLOAD}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toMatch(/^application\/json/);
    expect(body).toEqual([
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: "za.co.k53mentorai.app",
          sha256_cert_fingerprints: [PLAY, UPLOAD],
        },
      },
    ]);
  });

  it("drops malformed entries and serves [] rather than an error if none are left", async () => {
    for (const bad of [
      "not-a-fingerprint",
      PLAY.replace(/:/g, ""), // no colons
      PLAY.slice(0, -3), // 31 bytes
      `${PLAY}:00`, // 33 bytes
      PLAY.replace("AA", "GG"), // not hex
      `SHA256: ${PLAY}`, // keytool's label pasted along
      ",,",
    ]) {
      const { res, body } = await served(bad);
      expect(res.status, bad).toBe(200);
      expect(body, bad).toEqual([]);
    }
    const { body } = await served(`junk, ${PLAY}, ${PLAY.slice(3)}`);
    expect(body[0].target.sha256_cert_fingerprints).toEqual([PLAY]);
  });

  it("accepts lowercase and duplicates, normalising to one uppercase entry", () => {
    expect(appLinkFingerprints(`${PLAY.toLowerCase()},${PLAY}`)).toEqual([PLAY]);
  });

  it("never publishes the committed public debug key", async () => {
    // Anyone can sign with it (password `android`), so listing it would let a
    // look-alike app verify for our links and receive their one-time tokens.
    expect(appLinkFingerprints(PUBLIC_DEBUG_KEY_SHA256)).toEqual([]);
    expect((await served(PUBLIC_DEBUG_KEY_SHA256.toLowerCase())).body).toEqual([]);
    const { body } = await served(`${PUBLIC_DEBUG_KEY_SHA256},${PLAY}`);
    expect(body[0].target.sha256_cert_fingerprints).toEqual([PLAY]);
  });
});

describe("/.well-known/apple-app-site-association (off until iOS)", () => {
  it("is 404 when unset or malformed", () => {
    vi.stubEnv("IOS_APP_LINK_APP_ID", "");
    expect(appleAssociation().status).toBe(404);
    for (const bad of ["za.co.k53mentorai.app", "ABCDE12345.com.other.app", "abcde12345.za.co.k53mentorai.app"]) {
      vi.stubEnv("IOS_APP_LINK_APP_ID", bad);
      expect(appleAssociation().status, bad).toBe(404);
    }
  });

  it("claims only the app-link paths once a Team ID is configured", async () => {
    vi.stubEnv("IOS_APP_LINK_APP_ID", "ABCDE12345.za.co.k53mentorai.app");
    const res = appleAssociation();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toMatch(/^application\/json/);
    expect(await res.json()).toEqual({
      applinks: {
        details: [
          { appIDs: ["ABCDE12345.za.co.k53mentorai.app"], components: [{ "/": "/auth/callback" }] },
        ],
      },
    });
  });
});

// ── The web, the shell config, the manifest and MainActivity agree ──────────

const root = path.resolve(__dirname, "..");
const config = createRequire(import.meta.url)(path.join(root, "mobile/capacitor.config.js")) as {
  appId: string;
  server: { url: string };
  plugins: { AppLinks: { host: string; paths: string[] } };
};
const manifest = readFileSync(path.join(root, "mobile/android/app/src/main/AndroidManifest.xml"), "utf8")
  // Comments mention paths in prose; only real elements count.
  .replace(/<!--[\s\S]*?-->/g, "");
const mainActivity = readFileSync(
  path.join(root, "mobile/android/app/src/main/java/za/co/k53mentorai/app/MainActivity.java"),
  "utf8",
);

/** The <intent-filter> blocks that handle VIEW links. */
const viewFilters = [...manifest.matchAll(/<intent-filter([^>]*)>([\s\S]*?)<\/intent-filter>/g)]
  .filter((m) => m[2].includes("android.intent.action.VIEW"))
  .map((m) => ({ attrs: m[1], body: m[2] }));
const dataAttr = (body: string, attr: string) =>
  [...body.matchAll(new RegExp(`android:${attr}="([^"]*)"`, "g"))].map((m) => m[1]);

describe("App Link host and paths are the same everywhere", () => {
  it("the shell config's allowlist is the web's", () => {
    expect(config.appId).toBe(ANDROID_PACKAGE);
    expect(config.plugins.AppLinks.host).toBe(APP_LINK_HOST);
    expect(config.plugins.AppLinks.paths).toEqual([...APP_LINK_PATHS]);
    // The production build loads the host the links point at.
    expect(new URL(config.server.url).host).toBe(APP_LINK_HOST);
  });

  it("the manifest claims exactly those links, verified, and nothing wider", () => {
    expect(viewFilters).toHaveLength(1);
    const [filter] = viewFilters;
    expect(filter.attrs).toContain('android:autoVerify="true"');
    expect(filter.body).toContain("android.intent.category.BROWSABLE");
    expect(filter.body).toContain("android.intent.category.DEFAULT");
    expect(dataAttr(filter.body, "scheme")).toEqual(["https"]);
    expect(dataAttr(filter.body, "host")).toEqual([APP_LINK_HOST]);
    expect(dataAttr(filter.body, "path")).toEqual([...APP_LINK_PATHS]);
    // A prefix or pattern would hand the app every link to the site.
    for (const wide of ["pathPrefix", "pathPattern", "pathAdvancedPattern", "pathSuffix"]) {
      expect(dataAttr(filter.body, wide), wide).toEqual([]);
    }
  });

  it("MainActivity reads that allowlist and checks scheme, host and exact path", () => {
    expect(mainActivity).toContain('getPluginConfiguration("AppLinks")');
    expect(mainActivity).toMatch(/"https"\.equals\(link\.getScheme\(\)\)/);
    expect(mainActivity).toMatch(/host\.equals\(link\.getHost\(\)\)/);
    expect(mainActivity).toMatch(/Arrays\.asList\(paths\)\.contains\(path\)/);
    expect(mainActivity).toContain("FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY");
  });

  it("every claimed path is a real route on the site", () => {
    for (const p of APP_LINK_PATHS) {
      expect(existsSync(path.join(root, "src/app", p, "route.ts")), p).toBe(true);
    }
  });
});
