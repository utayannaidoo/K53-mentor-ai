// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

/**
 * Account deletion (and sign-out) clear the store, then navigate to `/`. The
 * store's provider lives in the (app) layout, so that navigation unmounts it,
 * which used to cancel the debounced save, and the cleared state never reached
 * localStorage. In demo mode the "deleted" profile came straight back; in
 * production a deleted account's history stayed on the device. The provider
 * must flush on unmount.
 */

vi.mock("@/lib/env", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/env")>()),
  isSupabaseConfigured: false,
}));
vi.mock("@/lib/supabase/client", () => ({ createClient: () => null }));
vi.mock("@/lib/analytics", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/analytics")>()),
  identify: () => {},
  resetAnalytics: () => {},
  track: () => {},
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
afterEach(() => {
  root = null;
  localStorage.clear();
});

describe("StudyStoreProvider", () => {
  it("writes a cleared store to localStorage when it unmounts before the debounced save", async () => {
    const { StudyStoreProvider, useStudyStore } = await import("@/hooks/use-study-store");
    const { STORAGE_KEY } = await import("@/lib/store/local-store");

    let store: ReturnType<typeof useStudyStore> | null = null;
    function Probe() {
      store = useStudyStore();
      return null;
    }

    const host = document.createElement("div");
    root = createRoot(host);
    await act(async () => {
      root!.render(React.createElement(StudyStoreProvider, null, React.createElement(Probe)));
    });
    // Wait for the store to hydrate, then sign in locally (demo mode) and let
    // the debounced save land.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(store!.ready).toBe(true);
    await act(async () => {
      store!.signInLocal("Thandi", "thandi@example.com");
    });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 400));
    });
    expect(localStorage.getItem(STORAGE_KEY)).toContain("thandi@example.com");

    // What handleDelete does, then the navigation that unmounts the layout,
    // all inside the 250ms debounce window.
    await act(async () => {
      store!.resetProgress();
      await store!.signOut();
    });
    act(() => root!.unmount());

    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as { profile?: unknown; ownerEmail?: unknown };
    expect(saved.profile ?? null).toBeNull();
    expect(saved.ownerEmail ?? null).toBeNull();
  });
});
