import type { Metadata } from "next";

/**
 * The page is a client component, so its metadata lives here.
 *
 * Without this it inherited the home page's title and `index, follow`, while its
 * server HTML is only a spinner: the store has to load from localStorage before
 * the wizard can decide what to show. So the page every "Start studying free"
 * button points to read as a blank duplicate of the home page. It is a step in
 * the app, not content, so it stays out of the index like /login and /signup.
 */
export const metadata: Metadata = {
  title: "Set up your K53 study plan",
  description:
    "Pick your licence code and tell us what you find hardest, and K53 Mentor AI builds your study plan around it.",
  robots: { index: false, follow: true },
};

export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
