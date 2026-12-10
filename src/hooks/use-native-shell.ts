"use client";

import { useSyncExternalStore } from "react";
import { parseNativeShell, type NativeShell } from "@/lib/native/shell";

// The user agent never changes for the life of a page, so there is nothing to
// subscribe to.
const subscribe = () => () => {};

// useSyncExternalStore compares snapshots by identity: parse once and keep
// returning the same object, or every render would look like a change.
let cache: { ua: string; shell: NativeShell | null } | undefined;
function getSnapshot(): NativeShell | null {
  const ua = navigator.userAgent;
  if (cache?.ua !== ua) cache = { ua, shell: parseNativeShell(ua) };
  return cache.shell;
}

// The server cannot know and does not try: reading the header would make
// every page that renders this dynamic. Hydration renders "not in the app",
// then React re-renders with the client's answer.
const getServerSnapshot = (): NativeShell | null => null;

/**
 * The Android/iOS app shell this page is running in, or null in a browser.
 * See src/lib/native/shell.ts for what the shell changes and why.
 *
 * For rendering. In an effect that runs once on mount, call
 * `currentNativeShell()` instead: during hydration this hook still answers
 * with the server's null.
 */
export function useNativeShell(): NativeShell | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
