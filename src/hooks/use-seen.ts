"use client";

import * as React from "react";

/** How often to look, and how many looks in a row count as "seen" (about 1s). */
const CHECK_EVERY_MS = 500;
const CHECKS_NEEDED = 2;

/**
 * Whether a person could see this element right now: its middle is on the
 * screen and nothing is drawn over it. IntersectionObserver alone can't tell,
 * because it ignores whatever is on top: the fixed bottom nav, a dialog, or
 * the tour's dimmed backdrop.
 */
export function isUncovered(el: Element): boolean {
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.height === 0) return false;
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  if (x < 0 || y < 0 || x >= window.innerWidth || y >= window.innerHeight) return false;
  const top = document.elementFromPoint(x, y);
  return top !== null && el.contains(top);
}

/**
 * Calls `onSeen` once, after the element has been in plain view for about a
 * second. It keeps checking until then, so scrolling to it later still counts.
 */
export function useSeen(ref: React.RefObject<Element | null>, onSeen: () => void): void {
  React.useEffect(() => {
    let streak = 0;
    const timer = window.setInterval(() => {
      const el = ref.current;
      // A tab in the background isn't being looked at.
      streak = el && !document.hidden && isUncovered(el) ? streak + 1 : 0;
      if (streak < CHECKS_NEEDED) return;
      window.clearInterval(timer);
      onSeen();
    }, CHECK_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [ref, onSeen]);
}
