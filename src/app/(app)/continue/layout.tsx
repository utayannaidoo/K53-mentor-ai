import type { Metadata } from "next";

/**
 * The post-sign-in router: it waits for the account to load, then sends the
 * learner on. Nothing here is content, so it stays out of the index and has its
 * own title instead of inheriting the home page's.
 */
export const metadata: Metadata = {
  title: "Signing you in",
  robots: { index: false, follow: true },
};

export default function ContinueLayout({ children }: { children: React.ReactNode }) {
  return children;
}
