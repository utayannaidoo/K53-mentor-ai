"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { NaviGuide, type NaviGuideStep } from "@/components/onboarding/navi-guide";
import { useStudyStore } from "@/hooks/use-study-store";
import { hasFeature } from "@/lib/billing/plans";

/**
 * What the tour says about the Tutor tab. On Free the tab opens an upgrade
 * card, so say so here instead of letting the tour promise a tutor and then
 * walk the learner into a lock.
 */
const TUTOR_STEP: Record<"included" | "locked", NaviGuideStep> = {
  included: {
    target: "[data-tutorial='tutor-nav']",
    eyebrow: "Help when you need it",
    title: "Ask Navi anything",
    body: "Open Navi for a plain-language explanation, a worked example, or help when a rule does not make sense. I’ll stay with you as you practise.",
  },
  locked: {
    target: "[data-tutorial='tutor-nav']",
    eyebrow: "Help when you need it",
    title: "The AI tutor is here if you want it",
    body: "The AI tutor answers your own K53 questions and is a Premium feature. Everything you need to study is free, and every practice question already comes with a written explanation.",
  },
};

const tourSteps = (tutorIncluded: boolean): readonly NaviGuideStep[] => [
  {
    target: "[data-tutorial='today-plan']",
    eyebrow: "Your daily route",
    title: "Start with Today",
    body: "I’ve already put your next few tasks in order. Start with the first one — you never need to decide what to study from scratch.",
  },
  {
    target: "[data-tutorial='study-areas']",
    eyebrow: "Your learning picture",
    title: "See the areas that need you",
    body: "This is where your study areas live. Every answer you give sharpens it, and I use real answers, not guesses, to shape your plan.",
  },
  {
    target: "[data-tutorial='study-nav']",
    eyebrow: "Your study menu",
    title: "Choose how you want to practise",
    body: "Study is the hands-on menu: missions, flashcards, questions, signs, scenarios, mocks and controls. Next, Navi will show you where each choice lives.",
  },
  tutorIncluded ? TUTOR_STEP.included : TUTOR_STEP.locked,
  {
    target: "[data-tutorial='progress-nav']",
    eyebrow: "Your evidence",
    title: "Progress shows what your practice is changing",
    body: "Open Progress for readiness, mastery, streaks, mock results and the areas still needing work. Navi will explain the page later in this tour.",
  },
  {
    target: "[data-tutorial='licence-prep-nav']",
    eyebrow: "The next licence",
    title: "Licence Prep walks you through the yard test",
    body: "Every yard-test lesson is open on every plan, Free included. Pick a manoeuvre and follow it step by step, at your own pace.",
  },
  {
    target: "[data-tutorial='account-nav']",
    eyebrow: "Your controls",
    title: "Account keeps your plan and preferences together",
    body: "Use Account to change your study profile, theme, data saver, reminders and billing. Navi will take you there last so you know where to manage the app.",
  },
];

/** First-run orientation before Navi takes the learner into Study. */
export function TutorNavigator({ onComplete }: { onComplete: () => void }) {
  const router = useRouter();
  const { state } = useStudyStore();
  const tutorIncluded = hasFeature(state.tier, "tutor");
  const steps = React.useMemo(() => tourSteps(tutorIncluded), [tutorIncluded]);

  return (
    <NaviGuide
      steps={steps}
      onDismiss={onComplete}
      onFinish={() => {
        router.push("/study?tour=1");
      }}
      finishLabel="Explore Study"
      tourId="dashboard"
    />
  );
}
