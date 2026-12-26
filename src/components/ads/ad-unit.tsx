"use client";

import * as React from "react";
import Link from "next/link";
import { ADSENSE_CLIENT, ADSENSE_SCRIPT_SRC, ADSENSE_SLOT_APP, isAdsConfigured } from "@/lib/ads";
import { currentNativeShell, servesWebAds } from "@/lib/native/shell";
import { useNativeShell } from "@/hooks/use-native-shell";
import { cn } from "@/lib/utils";

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>> & { requestNonPersonalizedAds?: number };
  }
}

/**
 * Load the AdSense script once, and only for a browser that is actually going
 * to show an ad. Subscribers never request it: "no ads" means no ad network on
 * the page at all, not a hidden slot.
 */
function ensureAdScript() {
  if (document.querySelector(`script[src^="${ADSENSE_SCRIPT_SRC}"]`)) return;
  const script = document.createElement("script");
  script.async = true;
  script.src = `${ADSENSE_SCRIPT_SRC}?client=${ADSENSE_CLIENT}`;
  script.crossOrigin = "anonymous";
  document.head.appendChild(script);
}

/** Height of the development placeholder: about what an ad takes up. */
const PLACEHOLDER_HEIGHT = "min-h-[250px] sm:min-h-[100px]";

/**
 * One ad unit, with no opinion on who should see it. `AdSlot` (signed-in app)
 * and `PublicAdSlot` (marketing pages) decide that, and render this only once
 * they have. This file must stay free of the study store, because the public
 * pages import it and the store reaches the whole question bank.
 *
 * Renders nothing in production until AdSense is configured. In development an
 * unconfigured unit shows a labelled placeholder so the layout can be reviewed
 * without an AdSense account.
 *
 * The ad is requested only when the unit nears the viewport. Most visitors to
 * the home page never scroll past the hero, and field LCP is already about 4s,
 * so a slot nobody reaches should cost them nothing and not count as an
 * impression nobody saw.
 *
 * Until Google fills it, the unit takes up no room and shows nothing: no label,
 * no border, no held space. Google marks an answered request on the <ins>
 * (data-ad-status), but a blocked one, or one from an account still waiting for
 * approval, may get no answer at all. The label and frame used to show from the
 * start, so every guide carried two empty boxes headed "Advertisement", which is
 * what an AdSense reviewer saw. The cost is that the page below moves when an ad
 * arrives; requesting it 400px early keeps most of that off screen.
 *
 * Ads are requested non-personalised. Learners here can be 16 or 17, and there
 * is no consent banner; contextual ads need neither. Serving personalised ads
 * would need a consent flow first.
 *
 * Never inside the Android/iOS app: AdSense in an app's WebView puts the
 * AdSense account that pays for the website at risk (lib/native/shell).
 */
export function AdUnit({
  removeAdsHref,
  className,
}: {
  /** Where "Remove ads" goes: billing for a learner, pricing for a stranger. */
  removeAdsHref: string;
  className?: string;
}) {
  const frameRef = React.useRef<HTMLDivElement>(null);
  const insRef = React.useRef<HTMLModElement>(null);
  const shell = useNativeShell();

  React.useEffect(() => {
    const frame = frameRef.current;
    const ins = insRef.current;
    // Read live, not from the hook: during hydration the hook still says "not
    // in the app", and this effect would load AdSense inside the WebView.
    if (!isAdsConfigured || !frame || !ins || !servesWebAds(currentNativeShell())) return;

    const request = () => {
      // AdSense marks a filled unit; pushing twice for one <ins> throws.
      if (ins.dataset.adsbygoogleStatus) return;
      try {
        ensureAdScript();
        const queue = (window.adsbygoogle = window.adsbygoogle || []);
        queue.requestNonPersonalizedAds = 1;
        queue.push({});
      } catch {
        // An ad that fails to load must never break the page around it.
      }
    };

    if (typeof IntersectionObserver === "undefined") {
      request();
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        request();
      },
      { rootMargin: "400px 0px" },
    );
    observer.observe(frame);
    return () => observer.disconnect();
  }, []);

  if (!isAdsConfigured && process.env.NODE_ENV === "production") return null;
  if (!servesWebAds(shell)) return null;

  return (
    // A group, not an <aside>: a page can carry two of these, and two identically
    // named complementary landmarks inside <main> are what axe flags.
    // `group/ad` lets the label and the frame wait for a filled ad (see above).
    // The slot can't be display:none while it waits: AdSense measures its width.
    <div
      role="group"
      aria-label="Advertisement"
      className={cn(
        // web-only: the server renders this slot, "Remove ads" link included,
        // even for the store app (it can't see the user agent); without this
        // the app would show it until hydration removes it.
        "group/ad web-only mx-auto w-full max-w-5xl has-[ins[data-ad-status=unfilled]]:hidden",
        className,
      )}
    >
      <div
        className={cn(
          "mb-1.5 items-center justify-between text-2xs text-muted-foreground",
          isAdsConfigured ? "hidden group-has-[ins[data-ad-status=filled]]/ad:flex" : "flex",
        )}
      >
        <span className="uppercase tracking-wide">Advertisement</span>
        <Link href={removeAdsHref} className="font-medium text-primary hover:underline">
          Remove ads
        </Link>
      </div>
      <div
        ref={frameRef}
        className={cn(
          "overflow-hidden rounded-xl",
          isAdsConfigured
            ? "group-has-[ins[data-ad-status=filled]]/ad:border group-has-[ins[data-ad-status=filled]]/ad:border-border/60 group-has-[ins[data-ad-status=filled]]/ad:bg-muted/30"
            : "border border-border/60 bg-muted/30",
        )}
      >
        {isAdsConfigured ? (
          // Full-width responsive stays off: it widens the ad past its parent to
          // the screen edges, and this frame's overflow-hidden would clip it. A
          // clipped ad is a policy problem, not just an ugly one.
          <ins
            ref={insRef}
            className="adsbygoogle block"
            data-ad-client={ADSENSE_CLIENT}
            data-ad-slot={ADSENSE_SLOT_APP}
            data-ad-format="auto"
            data-full-width-responsive="false"
          />
        ) : (
          <div
            className={cn(
              "flex items-center justify-center px-4 text-center text-xs text-muted-foreground",
              PLACEHOLDER_HEIGHT,
            )}
          >
            Ad placeholder (set the NEXT_PUBLIC_ADSENSE_* values to serve real ads)
          </div>
        )}
      </div>
    </div>
  );
}
