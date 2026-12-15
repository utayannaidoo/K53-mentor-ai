"use client";

import * as React from "react";
import Link from "next/link";
import { canCheckoutWithPaystack } from "@/lib/native/shell";
import { useNativeShell } from "@/hooks/use-native-shell";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  GraduationCap,
  LineChart,
  Car,
  Bike,
  Truck,
  MessageSquareText,
  Settings,
  Flame,
  Sparkles,
  Lock,
  Zap,
} from "lucide-react";
import { Logo, LogoMark } from "@/components/shared/logo";
import { StreakBanner } from "@/components/app/streak-banner";
import { RankUpToast } from "@/components/engagement/rank-up-toast";
import { TestDayDialog } from "@/components/engagement/test-day-dialog";
import { ThemeToggle } from "@/components/shared/theme-toggle";
import { PageLoader } from "@/components/shared/page-loader";
import { AppShellSkeleton } from "@/components/app/app-shell-skeleton";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { useStudyStore } from "@/hooks/use-study-store";
import { hasFeature, PLAN_MAP, studyCodeOf } from "@/lib/billing/plans";
import { AdSlot } from "@/components/ads/ad-slot";
import { shellPlacesAd } from "@/lib/ads";
import { groupOf } from "@/lib/content/vehicle";
import { cn } from "@/lib/utils";

const LICENCE_PREP_ICON = { car: Car, motorcycle: Bike, heavy: Truck } as const;

interface NavItem {
  href: string;
  label: string;
  /**
   * Compact label for the mobile tab bar, where six cells split the viewport.
   * "Licence Prep" needs ~75px of the ~62px a cell gets on a 375px phone.
   */
  shortLabel?: string;
  /** Anchor for Navi's first-run tour (`[data-tutorial=…]`). */
  tutorial: string;
  icon: typeof LayoutDashboard;
  match: (path: string) => boolean;
  lockedForFree?: boolean;
}

/**
 * One list drives both navs. The mobile bar used to carry a filtered subset,
 * which left Licence Prep — and the eye test, only linked from it — with no
 * entry point at all on a phone, since the sidebar is `display: none` there.
 */
const NAV: NavItem[] = [
  { href: "/dashboard", label: "Today", tutorial: "today-nav", icon: LayoutDashboard, match: (p) => p === "/dashboard" },
  { href: "/study", label: "Study", tutorial: "study-nav", icon: GraduationCap, match: (p) => p.startsWith("/study") },
  { href: "/tutor", label: "Tutor", tutorial: "tutor-nav", icon: MessageSquareText, match: (p) => p.startsWith("/tutor") },
  { href: "/dashboard/progress", label: "Progress", tutorial: "progress-nav", icon: LineChart, match: (p) => p === "/dashboard/progress" },
  { href: "/licence-prep", label: "Licence Prep", shortLabel: "Licence", tutorial: "licence-prep-nav", icon: Car, match: (p) => p.startsWith("/licence-prep"), lockedForFree: true },
  { href: "/account", label: "Account", tutorial: "account-nav", icon: Settings, match: (p) => p.startsWith("/account") },
];

// Derived, not typed out: a cap change in plans.ts must not leave the upsell
// promising the old numbers.
const PREMIUM_UPSELL = `Remove ads and get the AI tutor — ${PLAN_MAP.premium.limits.tutorMessages} messages a day.`;
const PLUS_UPSELL = `Get ${PLAN_MAP.premium_plus.limits.tutorMessages} tutor messages a day, plus top-ups.`;


export function AppShell({ children }: { children: React.ReactNode }) {
  const { ready, accountHydrated, isAuthed, state } = useStudyStore();
  // Store apps sell nothing, so the sidebar's upgrade card isn't there.
  const sellsPlans = canCheckoutWithPaystack(useNativeShell());
  const router = useRouter();
  const pathname = usePathname();

  React.useEffect(() => {
    if (ready && accountHydrated && !isAuthed) router.replace("/login");
  }, [ready, accountHydrated, isAuthed, router]);

  // Nothing under the shell may render before the account lands. Until it
  // does, `state` is whatever this browser last cached — possibly another
  // account's tier and licence code — and the study surfaces snapshot their
  // queue on first render, so a queue built here would keep serving the wrong
  // vehicle's content for the whole session even after the account arrived.
  if (!ready || !accountHydrated) {
    return <AppShellSkeleton />;
  }
  if (!isAuthed) {
    return <PageLoader />; // redirecting to /login
  }

  const isPlus = state.tier === "premium_plus";
  const firstName = state.profile?.name?.split(" ")[0] ?? "Learner";
  const vehicleGroup = groupOf(studyCodeOf(state));
  // Belt and braces alongside groupOf's own fallback: an undefined value here
  // gets rendered as a component and takes the whole authed app down.
  const LicencePrepIcon = LICENCE_PREP_ICON[vehicleGroup] ?? Car;
  const prepLocked = !hasFeature(state.tier, "licencePrep");
  const iconFor = (item: NavItem) =>
    item.href === "/licence-prep" ? LicencePrepIcon : item.icon;

  return (
    <div className="flex min-h-dvh bg-background bg-app">
      {/* Desktop sidebar */}
      <aside className="glass-panel sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r px-3 py-4 shadow-[10px_0_30px_-22px_hsl(var(--shadow)/0.5)] md:flex">
        <Link href="/dashboard" className="px-2 py-1">
          <Logo />
        </Link>
        <nav className="mt-6 flex flex-1 flex-col gap-1">
          {NAV.map((item) => {
            const active = item.match(pathname);
            const locked = item.lockedForFree && prepLocked;
            const ItemIcon = iconFor(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                data-tutorial={item.tutorial}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "press flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
                  active
                    ? "bg-primary/10 text-primary shadow-[inset_0_0_0_1px_hsl(var(--primary)/0.18)]"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
                )}
              >
                <ItemIcon className="h-[1.15rem] w-[1.15rem]" />
                <span className="flex-1">{item.label}</span>
                {locked && <Lock className="h-3.5 w-3.5 opacity-60" />}
              </Link>
            );
          })}
        </nav>

        {!isPlus && sellsPlans && (
          <Link
            // Preselect the plan the copy is actually selling — free users are
            // being pitched Premium; Premium users, Premium Plus.
            href={
              state.tier === "free"
                ? "/account/billing?buy=premium"
                : "/account/billing?buy=premium_plus"
            }
            className="web-only mt-4 block rounded-xl border border-primary/20 bg-primary/[0.06] p-4 backdrop-blur-md transition-colors hover:bg-primary/10"
          >
            <div className="flex items-center gap-2 text-sm font-semibold text-primary">
              <Sparkles className="h-4 w-4" /> Upgrade
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {state.tier === "free"
                ? PREMIUM_UPSELL
                : PLUS_UPSELL}
            </p>
          </Link>
        )}
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="glass-panel sticky top-0 z-30 flex h-16 items-center justify-between border-b px-4 sm:px-6">
          <div className="flex items-center gap-2 md:hidden">
            <LogoMark className="h-8 w-8" />
          </div>
          <p className="hidden text-sm text-muted-foreground md:block">
            Good to see you, <span className="font-medium text-foreground">{firstName}</span>
          </p>
          <div className="flex items-center gap-2">
            {/* shrink-0 + nowrap: a 320px header leaves no slack, and a badge
                that wrapped ("123 days" on two lines) grew the bar instead.
                The unit labels drop below xs — at 320px a four-digit CP count
                plus "123 days" otherwise pushed the avatar off-screen (the
                icons keep both numbers identifiable). */}
            <Badge variant="default" className="shrink-0 gap-1 whitespace-nowrap font-mono">
              <Zap className="h-3 w-3" />
              {state.cp}
              <span className="hidden xs:inline">&nbsp;CP</span>
            </Badge>
            <Badge variant="accent" className="shrink-0 gap-1 whitespace-nowrap">
              <Flame className="h-3 w-3" />
              {state.streak.current}
              <span className="hidden xs:inline">
                &nbsp;{state.streak.current === 1 ? "day" : "days"}
              </span>
            </Badge>
            <ThemeToggle />
            <Link href="/account" aria-label="Account" className="shrink-0">
              <Avatar name={state.profile?.name ?? "Learner"} className="h-8 w-8" />
            </Link>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 px-4 pb-28 pt-6 sm:px-6 md:pb-10">
          {/* The tutor sizes itself to exactly viewport-minus-chrome so its
              composer stays clear of the tab bar; a banner above it pushed the
              input under the nav. The nudge matters most on the study hub,
              least on an immersive chat surface — hide it there. */}
          {pathname !== "/tutor" && <StreakBanner />}
          {children}
          {/* Free plan only, below the page's own content so it never sits
              between a learner and the thing they came to do. Keyed on the
              route: this shell survives navigation within a section, so without
              the key /study → /study/signs → /study is one ad for three pages. */}
          {shellPlacesAd(pathname) && <AdSlot key={pathname} className="mt-10" />}
        </main>
        <RankUpToast />
        <TestDayDialog />
      </div>

      {/* Mobile bottom nav. The padding bottoms out at the safe-area inset so
          a phone's home indicator never overlays the labels when the app runs
          standalone (installed PWA, viewportFit=cover). */}
      <nav className="glass-panel fixed inset-x-0 bottom-0 z-40 flex items-stretch border-t md:hidden pb-[max(0px,env(safe-area-inset-bottom))]">
        {NAV.map((item) => {
          const active = item.match(pathname);
          const locked = item.lockedForFree && prepLocked;
          const ItemIcon = iconFor(item);
          return (
            <Link
              key={item.href}
              href={item.href}
              data-tutorial={item.tutorial}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-w-0 flex-1 flex-col items-center gap-1 py-2.5 text-2xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/40",
                active ? "text-primary" : "text-muted-foreground",
              )}
            >
              {/* The lock rides the icon — six cells leave no room beside the label. */}
              <span className="relative inline-flex">
                <ItemIcon className="h-5 w-5" />
                {locked && (
                  <Lock className="absolute -right-1.5 -top-0.5 h-2.5 w-2.5 opacity-60" />
                )}
              </span>
              <span className="w-full truncate text-center">{item.shortLabel ?? item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

/** Shared section header used across app pages. */
export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}
