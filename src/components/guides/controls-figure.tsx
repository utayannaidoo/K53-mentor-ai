"use client";

import * as React from "react";
import { COCKPIT_CONTROLS, CockpitArt } from "@/components/study/cockpit-diagram";

/**
 * Beside the part instead of on it, in percent of the drawing, wherever a number
 * would hide what it points at or touch its neighbour on a phone. The others sit
 * on the part's own marker.
 */
const NUMBER_AT: Record<string, { x: number; y: number }> = {
  rearview: { x: 60.5, y: 9 },
  "mirror-left": { x: 7.5, y: 16 },
  "mirror-right": { x: 92.2, y: 16 },
  steering: { x: 81.5, y: 22.5 },
  gear: { x: 58, y: 61 },
  clutch: { x: 63.6, y: 76 },
  brake: { x: 70.8, y: 76 },
  accelerator: { x: 78, y: 76 },
  "parking-brake": { x: 56, y: 87 },
};

/**
 * The app's own cockpit drawing with numbered parts and a legend, for the
 * public vehicle-controls guide.
 *
 * Client only because the drawing's module is; the whole figure is in the
 * server's HTML. The drawing is hidden from assistive tech, and the legend is an
 * ordered list, so its numbering matches the picture without being read twice.
 */
export function ControlsFigure() {
  return (
    <figure className="mt-5">
      <div className="rounded-xl border border-border bg-card p-3 sm:p-5">
        <div className="relative" aria-hidden="true">
          <CockpitArt />
          {COCKPIT_CONTROLS.map((control, i) => {
            const at = NUMBER_AT[control.id] ?? control.pip;
            return (
              <span
                key={control.id}
                className="absolute flex h-5 w-5 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-primary text-2xs font-semibold tabular-nums text-primary-foreground sm:h-6 sm:w-6 sm:text-xs"
                style={{ left: `${at.x}%`, top: `${at.y}%` }}
              >
                {i + 1}
              </span>
            );
          })}
        </div>
      </div>
      <figcaption>
        <ol className="mt-4 grid list-inside list-decimal gap-x-6 gap-y-2 sm:grid-cols-2">
          {COCKPIT_CONTROLS.map((control) => (
            <li key={control.id}>
              <strong>{control.label}.</strong> {control.what}
            </li>
          ))}
        </ol>
      </figcaption>
    </figure>
  );
}
