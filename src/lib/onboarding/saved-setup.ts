import { CATEGORIES } from "@/lib/content/categories";
import type { CategoryId, LicenceGoal, OnboardingData, VehicleCode } from "@/types";

/**
 * The setup a signed-out visitor finished in onboarding, read back for the
 * page that asks them for an account.
 *
 * Half of the people who finished onboarding left at /signup without touching
 * the form, several of them within seconds (Dec 2026). The page gave no sign
 * that the answers they had just tapped in were kept, so it read as a wall in
 * front of the studying they were promised rather than the last step of it.
 *
 * Reads the raw study-state blob, like `signedInFromStateBlob`, because the
 * auth pages do not mount StudyStoreProvider. A blob with a `profile` belongs
 * to someone who already has an account, so it is not a guest's setup.
 */
export type SavedSetup = Pick<OnboardingData, "goal" | "vehicleCode" | "worryCategories">;

const GOAL_LABEL: Record<LicenceGoal, string> = {
  learners: "Learner's licence",
  drivers: "Driver's licence",
  both: "Learner's and driver's",
};

const CODE_SHORT: Record<VehicleCode, string> = {
  "8": "Code 08",
  A1: "Code A1",
  A: "Code A / A1",
  "10": "Code 10",
  "14": "Code 10 / 14",
};

export function guestSetupFromStateBlob(raw: string | null | undefined): SavedSetup | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as {
      profile?: unknown;
      onboarding?: Partial<OnboardingData> | null;
    } | null;
    const setup = parsed?.onboarding;
    if (!setup || parsed?.profile) return null;
    // Stored data can be old or hand-edited; an unknown value means no summary,
    // never a half-labelled one.
    if (!setup.goal || !(setup.goal in GOAL_LABEL)) return null;
    if (!setup.vehicleCode || !(setup.vehicleCode in CODE_SHORT)) return null;
    const worries = Array.isArray(setup.worryCategories) ? setup.worryCategories : [];
    return {
      goal: setup.goal,
      vehicleCode: setup.vehicleCode,
      worryCategories: worries.filter((id) => CATEGORIES.some((c) => c.id === id)),
    };
  } catch {
    return null;
  }
}

/** The two lines the signup page shows: what they chose, and where they start. */
export function describeSetup(setup: SavedSetup): { choice: string; start: string } {
  // In the order tapped: the first is where the plan starts.
  const first: CategoryId | undefined = setup.worryCategories[0];
  const name = CATEGORIES.find((c) => c.id === first)?.name;
  return {
    choice: `${GOAL_LABEL[setup.goal]} · ${CODE_SHORT[setup.vehicleCode]}`,
    start: name ? `Starting with ${name.toLowerCase()}` : "Covering every section",
  };
}
