// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import * as React from "react";
import fs from "node:fs";
import path from "node:path";
import { renderToString } from "react-dom/server";

/**
 * /delete-account is the "Delete account URL" in Google Play's Data safety
 * form (docs/mobile/handoff.md, "Account deletion"). Play requires the page to:
 *  - prominently name the app or developer (K53 Mentor);
 *  - list the steps to request deletion;
 *  - say what is deleted and what is kept;
 *  - work for someone who no longer has the app (public, no sign-in, an
 *    email route for anyone who can't sign in).
 * The store app shows it too, so it must carry no price and no buy link
 * (CLAUDE.md rule 7), and nothing on it or the links to it may be `web-only`.
 */

vi.mock("next/link", () => ({
  default: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) =>
    React.createElement("a", { href, className }, children),
}));

const ROOT = path.resolve(__dirname, "..");

async function render(modulePath: string) {
  const mod = (await import(modulePath)) as { default: React.ComponentType };
  return renderToString(React.createElement(mod.default));
}

function dom(html: string) {
  const host = document.createElement("div");
  host.innerHTML = html;
  return host;
}

/** The same price/buy-link test as tests/native-shell-marketing.test.ts, over the whole page. */
function steering(html: string) {
  const host = dom(html);
  // The shared nav and footer carry `web-only` pricing links; the app never paints those.
  host.querySelectorAll(".web-only").forEach((el) => el.remove());
  const prices = (host.textContent ?? "").match(/\bR\s?\d[\d\s,.]*/g) ?? [];
  const buyLinks = [...host.querySelectorAll("a[href]")]
    .map((a) => a.getAttribute("href")!)
    .filter((href) => /^\/pricing(?:[/?#]|$)/.test(href) || href === "#pricing" || /[?&](plan|buy)=/.test(href));
  return { prices, buyLinks };
}

describe("/delete-account", () => {
  it("names K53 Mentor in its title and heading", async () => {
    const { metadata } = await import("@/app/delete-account/page");
    const title = (metadata.title as { absolute: string }).absolute;
    expect(title).toMatch(/K53 Mentor/);
    const h1 = dom(await render("@/app/delete-account/page")).querySelector("h1");
    expect(h1?.textContent).toMatch(/^Delete your K53 Mentor.* account$/);
  });

  it("lists the in-app steps, in order, matching the real dialog's labels", async () => {
    const host = dom(await render("@/app/delete-account/page"));
    const steps = [...host.querySelectorAll("#in-the-app ~ div ol li, section ol li")].map((li) => li.textContent ?? "");
    expect(steps.length).toBeGreaterThanOrEqual(4);
    const text = steps.join("\n");
    // Each label the page tells people to tap must exist in the account page.
    const account = fs.readFileSync(path.join(ROOT, "src/app/(app)/account/page.tsx"), "utf8");
    for (const label of ["Account actions", "Delete account", "DELETE", "Email me a code", "Delete forever"]) {
      expect(text, label).toContain(label);
      expect(account, label).toContain(label);
    }
  });

  it("gives an email route for anyone who can't sign in or no longer has the app", async () => {
    const { SUPPORT_EMAIL } = await import("@/lib/constants");
    const host = dom(await render("@/app/delete-account/page"));
    const section = host.querySelector("#cant-sign-in")!.closest("section")!;
    const mailto = section.querySelector(`a[href^="mailto:${SUPPORT_EMAIL}"]`);
    expect(mailto).not.toBeNull();
    expect(section.querySelector('a[href="/reset-password"]')).not.toBeNull();
    expect(section.textContent).toMatch(/business day/);
  });

  it("covers driving-school owners, paid plans and people without an account", async () => {
    const host = dom(await render("@/app/delete-account/page"));
    for (const id of ["paid-plans", "school-owners", "no-account", "what-is-deleted", "what-is-kept"]) {
      expect(host.querySelector(`#${id}`), id).not.toBeNull();
    }
  });

  it("shows no price and no link to buy, and hides nothing from the app", async () => {
    const html = await render("@/app/delete-account/page");
    expect(steering(html)).toEqual({ prices: [], buyLinks: [] });
    // The page's own content hides nothing from the app.
    expect(dom(html).querySelector("main")!.querySelector(".web-only")).toBeNull();
  });

  it("is static and public: no auth-gated link, no request-time API", () => {
    const src = fs.readFileSync(path.join(ROOT, "src/app/delete-account/page.tsx"), "utf8");
    expect(src).not.toMatch(/["'`]use client["'`]/);
    expect(src).not.toMatch(/\b(cookies|headers|searchParams)\b\s*\(/);
    expect(src).not.toMatch(/href=["{]["`]?\/account/);
    const mw = fs.readFileSync(path.join(ROOT, "src/lib/supabase/middleware.ts"), "utf8");
    const gated = [...(mw.match(/const PROTECTED = \[([^\]]*)\]/)?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    expect(gated.length).toBeGreaterThan(0);
    expect(gated.some((p) => "/delete-account".startsWith(p))).toBe(false);
  });

  it("is in the sitemap with a date", async () => {
    const { default: sitemap } = await import("@/app/sitemap");
    const entry = sitemap().find((e) => e.url.endsWith("/delete-account"));
    expect(entry?.lastModified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("links to /delete-account", () => {
  const routeExists = fs.existsSync(path.join(ROOT, "src/app/delete-account/page.tsx"));

  function deletionLinks(html: string) {
    return [...dom(html).querySelectorAll('a[href="/delete-account"]')];
  }

  it("resolve to a real page", () => {
    expect(routeExists).toBe(true);
  });

  it("are in the footer, /privacy's rights section and /contact's POPIA section, visible in the app", async () => {
    const { Footer } = await import("@/components/landing/footer");
    const footer = deletionLinks(renderToString(React.createElement(Footer)));
    const privacy = deletionLinks(await render("@/app/privacy/page"));
    const contact = deletionLinks(await render("@/app/contact/page"));

    for (const [where, links] of [["footer", footer], ["privacy", privacy], ["contact", contact]] as const) {
      expect(links.length, where).toBeGreaterThan(0);
      for (const a of links) expect(a.closest(".web-only"), where).toBeNull();
    }
    const sectionTitle = (a: Element) => a.closest("section")?.querySelector("h2")?.textContent ?? "";
    expect(privacy.map(sectionTitle)).toContain("Your rights (POPIA)");
    expect(contact.map(sectionTitle)).toContain("Privacy requests (POPIA)");
  });
});

/**
 * The deleted-vs-kept lists are only worth publishing if they're true. Read the
 * migrations: every table that references auth.users must be accounted for in
 * the lists' sources, and every table the "deleted" list says cascades must
 * really end on ON DELETE CASCADE. A new user table fails here until someone
 * decides which list it belongs in.
 */
describe("the deleted-vs-kept lists match the migrations", () => {
  type Ref = { table: string; column: string; action: "cascade" | "set null" | "none"; order: number };

  function userReferences(): Ref[] {
    const dir = path.join(ROOT, "supabase/migrations");
    const refs: Ref[] = [];
    let order = 0;
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
      const sql = fs.readFileSync(path.join(dir, file), "utf8").replace(/--.*$/gm, "");
      for (const statement of sql.split(";")) {
        if (!/references\s+auth\.users/i.test(statement)) continue;
        const table = statement.match(
          /(?:create|alter)\s+table\s+(?:if\s+(?:not\s+)?exists\s+)?public\.(\w+)/i,
        )?.[1];
        if (!table) continue;
        for (const m of statement.matchAll(
          /(?:foreign\s+key\s*\(\s*(\w+)\s*\)|(\w+)\s+uuid\b[^,]*?)\s*references\s+auth\.users(?:\s*\(\s*id\s*\))?([^,)]*)/gi,
        )) {
          const column = (m[1] ?? m[2] ?? "?").toLowerCase();
          const tail = m[3].toLowerCase();
          const action = tail.includes("on delete cascade")
            ? "cascade"
            : tail.includes("on delete set null")
              ? "set null"
              : "none";
          refs.push({ table, column, action, order: order++ });
        }
      }
    }
    return refs;
  }

  it("accounts for every table that references a user", async () => {
    const { DELETED_ON_DELETION, KEPT_AFTER_DELETION } = await import("@/lib/account/deletion-retention");
    const sources = [...DELETED_ON_DELETION, ...KEPT_AFTER_DELETION].map((i) => i.source).join("\n");
    const tables = [...new Set(userReferences().map((r) => r.table))];
    expect(tables.length).toBeGreaterThan(20);
    const missing = tables.filter((t) => !new RegExp(`\\b${t}\\b`).test(sources));
    expect(missing, "Add these to src/lib/account/deletion-retention.ts").toEqual([]);
  });

  it("only claims a cascade where the newest foreign key really cascades", async () => {
    const { DELETED_ON_DELETION } = await import("@/lib/account/deletion-retention");
    const refs = userReferences();
    const claimed = DELETED_ON_DELETION.flatMap((i) => {
      // "0001 a, b(+c), d → ON DELETE CASCADE" / "0021 x → CASCADE"
      return [...i.source.matchAll(/(?:^|;\s*)\d{4}\s+([^→]+)→\s*(?:ON DELETE )?CASCADE/g)].flatMap((m) =>
        m[1].split(/[,\s]+/).map((s) => s.replace(/[.(].*$/, "").trim()).filter((s) => /^[a-z_]+$/.test(s)),
      );
    });
    expect(claimed).toContain("profiles");
    expect(claimed).toContain("tutor_conversations");
    const userTables = new Set(refs.map((r) => r.table));
    // The newest definition of each column wins (0041 rewrote several).
    const newest = new Map<string, Ref>();
    for (const r of refs) newest.set(`${r.table}.${r.column}`, r);
    for (const table of claimed.filter((t) => userTables.has(t))) {
      const columns = [...newest.values()].filter((r) => r.table === table);
      expect(columns.some((r) => r.action === "cascade"), `${table}: ${JSON.stringify(columns)}`).toBe(true);
    }
  });

  it("keeps the tables it says outlive deletion free of a cascading user key", async () => {
    const refs = userReferences();
    for (const table of ["plan_leads", "payment_events", "partner_commissions", "partner_first_payments", "email_suppressions", "billing_email_outbox"]) {
      expect(refs.some((r) => r.table === table && r.action === "cascade"), table).toBe(false);
    }
    // The school member row is detached, not deleted (0041).
    const member = refs.filter((r) => r.table === "school_members" && r.column === "user_id");
    expect(member.at(-1)?.action).toBe("set null");
    // An owed refund outlives the account, unlinked (0047 replaced 0028's cascade).
    const refund = refs.filter((r) => r.table === "pending_refunds" && r.column === "user_id");
    expect(refund.at(-1)?.action).toBe("set null");
  });

  it("states PostHog's event retention and that it records no screens", async () => {
    const { KEPT_AFTER_DELETION, ANALYTICS_RETENTION_MONTHS } = await import("@/lib/account/deletion-retention");
    const posthog = KEPT_AFTER_DELETION.find((i) => i.data.includes("PostHog"));
    expect(posthog?.outcome).toContain(`keeps events for ${ANALYTICS_RETENTION_MONTHS} months`);
    expect(posthog?.outcome).toContain("never records your screen");
    const analytics = fs.readFileSync(path.join(ROOT, "src/lib/analytics.ts"), "utf8");
    expect(analytics).toMatch(/disable_session_recording: true/);
  });

  it("states the outbox retention the refund cron enforces", async () => {
    const { KEPT_AFTER_DELETION } = await import("@/lib/account/deletion-retention");
    const { BILLING_EMAIL_RETENTION_DAYS } = await import("@/lib/billing/refund-retention");
    const outbox = KEPT_AFTER_DELETION.find((i) => i.source.includes("billing_email_outbox"));
    expect(outbox?.outcome).toContain(`${BILLING_EMAIL_RETENTION_DAYS} days after they are sent`);
    expect(outbox?.source).toMatch(/purgeSentBillingEmails/);
    const cron = fs.readFileSync(path.join(ROOT, "src/app/api/cron/refunds/route.ts"), "utf8");
    expect(cron).toMatch(/purgeSentBillingEmails\(admin\)/);
    const crons = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8")).crons as { path: string }[];
    expect(crons.map((c) => c.path)).toContain("/api/cron/refunds");
  });
});

/**
 * The completion time for emailed requests and the Information Officer are
 * owner decisions (docs/mobile/handoff.md). Each is one constant in BUSINESS,
 * and the page says nothing about it until it is set: no invented deadline.
 */
describe("owner decisions on /delete-account", () => {
  async function renderWith(business: Record<string, unknown>) {
    vi.resetModules();
    vi.doMock("@/lib/constants", async (importOriginal) => {
      const actual = await importOriginal<typeof import("@/lib/constants")>();
      return { ...actual, BUSINESS: { ...actual.BUSINESS, ...business } };
    });
    try {
      return dom(await render("@/app/delete-account/page"));
    } finally {
      vi.doUnmock("@/lib/constants");
      vi.resetModules();
    }
  }

  it("ships with neither decision made, and shows neither", async () => {
    const { BUSINESS } = await import("@/lib/constants");
    expect(BUSINESS.deletionRequestDays).toBeNull();
    const host = dom(await render("@/app/delete-account/page"));
    expect(host.querySelector("#request-deadline")).toBeNull();
    expect(host.querySelector("#information-officer")).toBeNull();
    const emailRoute = host.querySelector("#cant-sign-in")!.closest("section")!;
    expect(emailRoute.textContent).not.toMatch(/within \d+ days/);
  });

  it("shows each one once it is set, in the email-request section", async () => {
    const host = await renderWith({ deletionRequestDays: 30, informationOfficer: "A. Owner" });
    const section = host.querySelector("#cant-sign-in")!.closest("section")!;
    expect(section.querySelector("#request-deadline")?.textContent).toMatch(/within 30 days/);
    expect(section.querySelector("#information-officer")?.textContent).toMatch(/A\. Owner/);
  });
});

describe("deletion and an owed refund", () => {
  it("tells a paid learner the refund outlives the account", async () => {
    const host = dom(await render("@/app/delete-account/page"));
    const section = host.querySelector("#paid-plans")!.closest("section")!;
    expect(section.textContent).toMatch(/your account is still deleted\s+and the refund stays owed/);
  });
});
