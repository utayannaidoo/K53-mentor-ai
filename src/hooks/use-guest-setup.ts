"use client";

import { useSyncExternalStore } from "react";
import { STORAGE_KEY } from "@/lib/store/storage-key";
import { guestSetupFromStateBlob, type SavedSetup } from "@/lib/onboarding/saved-setup";

// The study store saves the setup on its way out of /onboarding, which can land
// just after this page first renders. React re-reads the snapshot right after
// subscribing, so that late write is picked up without an event of its own.
function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

// useSyncExternalStore compares snapshots by identity: parse once per blob.
let cache: { raw: string | null; setup: SavedSetup | null } | undefined;
function getSnapshot(): SavedSetup | null {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    // Private mode or blocked site data: the page simply shows no summary.
  }
  if (!cache || cache.raw !== raw) cache = { raw, setup: guestSetupFromStateBlob(raw) };
  return cache.setup;
}

const getServerSnapshot = (): SavedSetup | null => null;

/** The setup a signed-out visitor just finished in onboarding, or null. */
export function useGuestSetup(): SavedSetup | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
