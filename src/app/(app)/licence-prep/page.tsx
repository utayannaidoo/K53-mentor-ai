"use client";

import Link from "next/link";
import { Car, Bike, Truck, Clock, ArrowRight, Lock, Sparkles, CheckCircle2, Eye } from "lucide-react";
import { PageHeader } from "@/components/app/app-shell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { buttonVariants } from "@/components/ui/button";
import { useStudyStore } from "@/hooks/use-study-store";
import { canCheckoutWithPaystack, upgradeHref } from "@/lib/native/shell";
import { useNativeShell } from "@/hooks/use-native-shell";
import { hasFeature, studyCodeOf } from "@/lib/billing/plans";
import { MODULE_META } from "@/lib/content/meta";
import { groupOf } from "@/lib/content/vehicle";
import { cn, glass } from "@/lib/utils";
import { LicencePrepNavigator } from "@/components/onboarding/route-navigator";

const DIFFICULTY = { 1: "Easy", 2: "Moderate", 3: "Advanced" } as const;

const GROUP_ICON = { car: Car, motorcycle: Bike, heavy: Truck } as const;
const GROUP_BLURB = {
  car: "Parallel parking, alley docking, three-point turns and more",
  motorcycle: "Slow ride, figure-8, incline starts and emergency stops",
  heavy: "Coupling, air-brake checks and the pre-trip inspection",
} as const;

export default function LicencePrepPage() {
  const { state } = useStudyStore();
  // Store apps sell nothing: no upgrade banner, and locked cards go to billing
  // with no `?buy=` (src/lib/native/shell.ts).
  const shell = useNativeShell();
  const unlocked = hasFeature(state.tier, "licencePrep");
  const group = groupOf(studyCodeOf(state));
  const GroupIcon = GROUP_ICON[group];
  // The list is the pitch, so it renders for locked learners too — from the
  // bundled metadata. The steps themselves are Premium Plus and arrive with
  // the content pack.
  const modules = MODULE_META.filter((m) => (m.group ?? "car") === group);

  return (
    <div className="mx-auto max-w-5xl">
      <div data-tutorial="licence-overview">
        <PageHeader
          title="Driver's licence prep"
          description="Step-by-step cook-mode guides for the K53 yard test."
        />
      </div>

      {!unlocked && canCheckoutWithPaystack(shell) && (
        <Card className="web-only mb-6 flex flex-wrap items-center justify-between gap-4 border-primary/25 bg-primary/[0.06] p-5 shadow-glass backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Sparkles className="h-5 w-5" />
            </span>
            <div>
              <p className="font-medium text-foreground">Unlock yard-test mastery</p>
              <p className="text-sm text-muted-foreground">
                {GROUP_BLURB[group]} — Premium Plus.
              </p>
            </div>
          </div>
          <Link href={upgradeHref("premium_plus", shell)} className={cn(buttonVariants())}>
            Upgrade to Premium Plus <ArrowRight />
          </Link>
        </Card>
      )}

      {/*
        Not a MODULE_META entry — the eye test is a DLTC admin step, not a
        yard-test manoeuvre, so it doesn't fit that content model. And unlike
        the module cards below it, it is NOT gated: the screener is free on
        every tier. It keeps its place here because this is the page about
        getting licensed, and a free card sitting among locked ones on a page
        headed by an upgrade banner needs to say so — hence the badge.
      */}
      <Link
        href="/eye-test"
        className="group mb-4 block"
        data-tutorial="licence-eye-test"
      >
        <Card
          className={cn(
            glass,
            "hover-elevate flex items-center justify-between gap-4 p-5",
          )}
        >
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Eye className="h-5 w-5" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-base font-semibold tracking-tight">Eye test</h3>
                {!unlocked && <Badge variant="secondary">Free</Badge>}
              </div>
              <p className="text-sm text-muted-foreground">
                The tumbling-E screener the DLTC uses before they&apos;ll book your test
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        </Card>
      </Link>

      <div data-tutorial="licence-modules" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {modules.map((m) => {
          const done = state.driverProgress[m.id]?.length ?? 0;
          const pct = Math.round((done / m.stepCount) * 100);
          const complete = done === m.stepCount;
          return (
            <Link
              key={m.id}
              href={unlocked ? `/licence-prep/${m.id}` : upgradeHref("premium_plus", shell)}
              className="group"
            >
              <Card className={cn(glass, "hover-elevate flex h-full flex-col p-5")}>
                <div className="flex items-start justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <GroupIcon className="h-5 w-5" />
                  </span>
                  {unlocked ? (
                    complete ? (
                      <Badge variant="success" className="gap-1"><CheckCircle2 className="h-3 w-3" /> Done</Badge>
                    ) : (
                      <Badge variant="secondary">{DIFFICULTY[m.difficulty]}</Badge>
                    )
                  ) : (
                    <Lock className="h-4 w-4 text-muted-foreground" />
                  )}
                </div>
                <h3 className="mt-4 font-display text-lg font-semibold tracking-tight">{m.name}</h3>
                <p className="mt-1 flex-1 text-sm text-muted-foreground">{m.summary}</p>

                <div className="mt-4 flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {m.estMinutes} min</span>
                  <span>·</span>
                  <span>{m.stepCount} steps</span>
                </div>
                {unlocked && (
                  <div className="mt-3">
                    <Progress value={pct} tone={complete ? "success" : "primary"} />
                    <p className="mt-1.5 text-2xs text-muted-foreground">{done}/{m.stepCount} practised</p>
                  </div>
                )}
              </Card>
            </Link>
          );
        })}
      </div>
      <LicencePrepNavigator />
    </div>
  );
}
