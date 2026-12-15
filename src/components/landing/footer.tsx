import Link from "next/link";
import { ShieldCheck, Lock } from "lucide-react";
import { Logo } from "@/components/shared/logo";
import { CopyrightYear } from "@/components/landing/copyright-year";
import { APP_NAME, SOCIAL_PROFILES, SUPPORT_EMAIL } from "@/lib/constants";
import { cn } from "@/lib/utils";

/**
 * `webOnly` links lead to pages the Android/iOS app is redirected away from
 * (the landing page and its price list; see storeAppRedirectPath). The app
 * hides them before first paint rather than offer a link that goes elsewhere.
 */
type FooterLink = { href: string; label: string; webOnly?: boolean };

const GROUPS: { title: string; links: FooterLink[] }[] = [
  {
    title: "Product",
    links: [
      { href: "/#features", label: "Features", webOnly: true },
      { href: "/pricing", label: "Pricing", webOnly: true },
      { href: "/onboarding", label: "Start studying" },
      { href: "/free-quiz", label: "Free K53 practice test" },
      // Not /licence-prep — that route is auth-gated, so every signed-out
      // visitor who tapped this got a blank frame then an unexplained login
      // screen. Pricing is where the yard-test modules are actually described.
      { href: "/pricing", label: "Driver's licence prep", webOnly: true },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/guides", label: "K53 guides" },
      { href: "/k53-questions", label: "K53 questions & answers" },
      { href: "/road-signs", label: "Road signs" },
      { href: "/#faq", label: "FAQ", webOnly: true },
      { href: "/#how", label: "How it works", webOnly: true },
      { href: "/for-driving-schools", label: "For driving schools" },
      { href: "/login", label: "Log in" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/about", label: "About us" },
      { href: "/contact", label: "Contact & support" },
      { href: "/privacy", label: "Privacy policy" },
      { href: "/terms", label: "Terms of service" },
      { href: "/refunds", label: "Refund & cancellation" },
      // Never webOnly: Play requires deletion to be findable in the app too.
      { href: "/delete-account", label: "Delete your account" },
      { href: "/sources", label: "Content sources" },
    ],
  },
];

export function Footer() {
  return (
    <footer className="border-t border-border bg-card/40">
      <div className="container py-12">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div className="space-y-3">
            <Logo />
            <p className="max-w-xs text-sm text-muted-foreground">
              The AI study coach for the South African K53 learner&apos;s and driver&apos;s
              licence. Diagnose, study smart, pass with confidence.
            </p>
            {/* The address in full, on every marketing page. "Contact us"
                lived under Legal, which is not where anyone looks when
                something is broken — and a visible support address is also
                what makes a payment page look like a real business. */}
            <p className="pt-1 text-sm text-muted-foreground">
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="font-medium text-foreground underline underline-offset-2 hover:text-primary"
              >
                {SUPPORT_EMAIL}
              </a>
            </p>
            {/* The site's own accounts, so a visitor (or a reviewer checking
                that the site is a real, maintained presence) can find them.
                "me" ties the profiles to this domain. */}
            <p className="text-sm text-muted-foreground">
              Follow us on{" "}
              {SOCIAL_PROFILES.map((p, i) => (
                <span key={p.url}>
                  {i > 0 && " and "}
                  <a
                    href={p.url}
                    rel="noopener noreferrer me"
                    className="font-medium text-foreground underline underline-offset-2 hover:text-primary"
                  >
                    {p.label}
                  </a>
                </span>
              ))}
            </p>
            <div className="flex flex-wrap gap-3 pt-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5" /> Secure payments
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5" /> Aligned to the official K53 manual
              </span>
            </div>
          </div>
          {GROUPS.map((g) => (
            <div key={g.title}>
              {/* h3, not h4 — the page's last heading before this is an h2, and
                  skipping a level breaks heading-based navigation. */}
              <h3 className="text-sm font-semibold text-foreground">{g.title}</h3>
              <ul className="mt-3 space-y-2">
                {g.links.map((l) => (
                  <li key={l.label} className={cn(l.webOnly && "web-only")}>
                    <Link
                      href={l.href}
                      // py-1 lifts these from a 17px tap target to ~28px.
                      className="inline-block py-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>
            © <CopyrightYear year={new Date().getFullYear()} /> {APP_NAME}. Not affiliated with or endorsed by the RTMC.
          </p>
          <p>Made for South African roads. 🇿🇦</p>
        </div>
      </div>
    </footer>
  );
}
