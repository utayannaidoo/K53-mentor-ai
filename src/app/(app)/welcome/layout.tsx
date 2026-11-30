import type { Metadata } from "next";

/**
 * First-run introduction for a learner who has just set up. A client page that
 * redirects anyone else, so its server HTML is empty: kept out of the index,
 * and given its own title instead of inheriting the home page's.
 */
export const metadata: Metadata = {
  title: "Welcome",
  robots: { index: false, follow: true },
};

export default function WelcomeLayout({ children }: { children: React.ReactNode }) {
  return children;
}
