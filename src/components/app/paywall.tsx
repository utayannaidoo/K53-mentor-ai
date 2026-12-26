"use client";

import * as React from "react";
import Link from "next/link";
import { Lock, Check, Sparkles } from "lucide-react";
import { Card } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { PLAN_MAP, monthlyPrice, tierForFeature, type FeatureKey } from "@/lib/billing/plans";
import type { SubscriptionTier } from "@/types";
import { track } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { useNativeShell } from "@/hooks/use-native-shell";
import { useSeen } from "@/hooks/use-seen";
import { STORE_APP_NOT_FOR_SALE, canCheckoutWithPaystack } from "@/lib/native/shell";

const DEFAULT_BENEFITS = [
  "AI tutor whenever you're stuck",
  "AI road-sign scanner",
  "No ads, anywhere in the app",
];

/**
 * The upgrade moment: what is locked, the button and the price, in that order.
 *
 * The button sits above the benefits on purpose. The card used to be about
 * 560px tall with the button last, so on a common phone it opened underneath
 * the bottom nav with the price off the screen, and there was no visible way
 * to buy until you scrolled.
 */
export function Paywall({
  title,
  description,
  cta,
  href,
  icon,
  feature,
  featureKey,
  plan,
  benefits = DEFAULT_BENEFITS,
  storeAppNote = STORE_APP_NOT_FOR_SALE,
  className,
}: {
  title: string;
  description: string;
  cta?: string;
  href?: string;
  icon?: React.ReactNode;
  /** Which feature hit its limit — makes paywall funnels comparable in analytics. */
  feature?: string;
  /**
   * Which capability gate this is. When given (and no explicit plan/href),
   * the CTA deep-links straight into that plan's checkout (`?buy=`), so a
   * learner who just hit the wall never re-chooses between two cards they
   * don't need to compare.
   */
  featureKey?: FeatureKey;
  /** Explicit pitch tier — overrides featureKey. */
  plan?: SubscriptionTier;
  benefits?: string[];
  /**
   * What the store app shows in place of the button and the price. The app
   * can't sell plans (store billing rules), so the default says so; pass
   * null where the account already has everything there is to buy.
   */
  storeAppNote?: string | null;
  className?: string;
}) {
  // Inside the store app: no button, no price, no link to buy. The hook
  // answers "browser" while hydrating, so the browser's button and price line
  // also carry `web-only`, which the pre-paint attribute hides at once.
  const inStoreApp = !canCheckoutWithPaystack(useNativeShell());
  React.useEffect(() => {
    track("paywall_viewed", { feature: feature ?? "unknown" });
  }, [feature]);

  // `paywall_viewed` only says the card rendered. This says the button could
  // actually be seen, which is the number clicks should be compared with.
  const ctaRef = React.useRef<HTMLAnchorElement>(null);
  const onCtaSeen = React.useCallback(
    () => track("paywall_cta_seen", { feature: feature ?? "unknown" }),
    [feature],
  );
  useSeen(ctaRef, onCtaSeen);

  const pitchedPlan = plan ?? (featureKey ? tierForFeature(featureKey) : "premium");
  const target =
    href ?? (featureKey || plan ? `/account/billing?buy=${pitchedPlan}` : "/account/billing");
  const defaultCta = `Unlock with ${PLAN_MAP[pitchedPlan].name}`;
  const fromPrice = monthlyPrice(PLAN_MAP[pitchedPlan]);

  return (
    <Card className={cn("mx-auto max-w-md overflow-hidden p-0", className)}>
      {/* Soft-tinted header in the app's own glass language. */}
      <div className="flex items-center gap-3 border-b border-border/60 bg-primary/[0.07] px-5 py-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          {icon ?? <Lock className="h-5 w-5" />}
        </div>
        <h2 className="font-display text-lg font-semibold leading-snug tracking-tight text-foreground">
          {title}
        </h2>
      </div>

      <div className="p-5">
        <p className="text-sm text-muted-foreground">{description}</p>

        {!inStoreApp && (
          <div className="web-only">
            <Link
              ref={ctaRef}
              href={target}
              onClick={() =>
                track("paywall_cta_clicked", { feature: feature ?? "unknown", button: "unlock" })
              }
              className={cn(buttonVariants({ size: "lg" }), "mt-4 w-full gap-2")}
            >
              <Sparkles className="h-4 w-4" /> {cta ?? defaultCta}
            </Link>
            <p className="mt-2.5 text-center text-xs text-muted-foreground">
              From R{fromPrice}/month — less than one failed test booking.{" "}
              <Link
                href="/account/billing"
                onClick={() =>
                  track("paywall_cta_clicked", { feature: feature ?? "unknown", button: "compare" })
                }
                className="text-primary hover:underline"
              >
                Compare plans
              </Link>
            </p>
          </div>
        )}

        {benefits.length > 0 && (
          <ul className="mt-4 space-y-2 border-t border-border/60 pt-4">
            {benefits.map((b) => (
              <li key={b} className="flex items-start gap-2.5 text-sm text-foreground">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                {b}
              </li>
            ))}
          </ul>
        )}

        {inStoreApp && storeAppNote ? (
          <p className="mt-4 border-t border-border/60 pt-4 text-sm text-muted-foreground">
            {storeAppNote}
          </p>
        ) : null}
      </div>
    </Card>
  );
}
