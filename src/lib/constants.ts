import type { CategoryId } from "@/types";

export const APP_NAME = "K53 Mentor AI";
export const APP_SHORT = "K53 Mentor";
export const APP_TAGLINE =
  "Pass your licence faster with an AI coach that knows exactly what you need to study.";
export const APP_DESCRIPTION =
  "K53 Mentor AI diagnoses your weak spots in minutes, then builds a personalised, spaced-repetition study plan for the South African learner's and driver's licence tests — not just another question bank.";

/**
 * The description search results show for the homepage and any page without
 * its own. Written for someone who has not heard of the product: it names what
 * they searched for (the test, the questions, the signs, the codes) before it
 * names the coach. APP_DESCRIPTION stays as the product pitch for the PWA
 * manifest, where the reader has already installed the app.
 */
export const SEO_DESCRIPTION =
  "Free K53 learner's licence test practice for South Africa: questions and answers, every road sign explained, timed mock exams and driver's test prep for Code 8, Code 10, Code 14 and motorcycles — with an AI coach that finds your weak sections.";

export const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

/**
 * Bare host, for copy that reads as a domain rather than a link — the share
 * card, placeholder addresses. Derived from SITE_URL rather than written out,
 * because the hardcoded version drifted: the share image spent months telling
 * WhatsApp recipients to visit a domain the project does not own.
 * Regex rather than `new URL()` so a malformed env value degrades instead of
 * throwing at module scope in a client bundle.
 */
export const SITE_DOMAIN = SITE_URL.replace(/^https?:\/\//, "").replace(/\/+$/, "");

/**
 * National learner's-licence pass rates, before and after the RTMC's
 * Computerised Learner's Licence Testing rollout (2021→). Source: Road Traffic
 * Management Corporation figures reported May 2026 (The Citizen, ITWeb, IOL):
 * "the pass rate has plummeted from 68% to 40%". Overall pass rate, not a
 * first-attempt figure — marketing copy must not call it one.
 */
export const PASS_RATE_NOW = 40;
export const PASS_RATE_BEFORE = 68;

/**
 * Official learner's licence test format (per the K53 manual, p4).
 * 64 questions across three sections — you must reach the pass mark in EACH
 * section as well as overall.
 */
export const EXAM_FORMAT = {
  totalQuestions: 64,
  passMark: 51, // 23 + 22 + 6
  // Per-section minimums on the real learner's test.
  sections: {
    controls: { questions: 8, pass: 6 },
    signs: { questions: 28, pass: 23 },
    rules: { questions: 28, pass: 22 },
  },
} as const;

export type ExamSection = keyof typeof EXAM_FORMAT.sections;

/**
 * Which exam section each study category is examined under.
 *
 * Lives beside the exam format rather than in the question sampler, because the
 * readiness model needs it too — a pass probability that ignores the
 * per-section rule is just the overall average wearing a percentage sign.
 */
export const SECTION_OF: Record<CategoryId, ExamSection> = {
  controls: "controls",
  signs: "signs",
  rules: "rules",
  intersections: "rules",
  parking: "rules",
  following_distance: "rules",
  hazard_awareness: "rules",
};

/**
 * How a section is named to a learner. Beside SECTION_OF because the moment two
 * surfaces name the same section they must agree — the mock's results table and
 * the dashboard's "what's blocking you" line are the same three words about the
 * same three sections, and a second copy is how they stop being.
 */
export const SECTION_LABEL: Record<ExamSection, string> = {
  controls: "Vehicle controls",
  signs: "Road signs & markings",
  rules: "Rules of the road",
};

/**
 * Public support/refund inbox, rendered on /contact and /refunds.
 *
 * The domain address: Cloudflare Email Routing forwards it to the role Gmail
 * (docs/ops/launch-runbook.md §5), so the inbox behind it is unchanged. A
 * Gmail address on the refund page read as a side project to the people
 * deciding whether to trust us with a card.
 */
export const SUPPORT_EMAIL = "support@k53mentorai.co.za";

/**
 * The independence line, shown inside the app (Account → Help & support), so a
 * learner never takes the app for a government service. Google Play's
 * government-impersonation guidance wants it visible to users.
 */
export const NOT_AFFILIATED =
  "K53 Mentor AI is independent and not affiliated with the Department of Transport, the RTMC or any testing centre.";

/**
 * The person who builds and runs the site: named on /about and as the guides'
 * author. Google's helpful-content guidance asks for a byline that leads to who
 * wrote the page; "K53 Mentor AI" alone told a reader nothing.
 */
export const FOUNDER_NAME = "Utayan Naidoo";

/**
 * The site's own social profiles, linked from the footer and /about and listed
 * as the Organization's sameAs, which is how search engines tie the accounts to
 * the domain. Both profiles link back to k53mentorai.co.za.
 */
export const SOCIAL_PROFILES = [
  { label: "TikTok", url: "https://www.tiktok.com/@k53mentorai" },
  { label: "Instagram", url: "https://www.instagram.com/k53mentorai/" },
] as const;

/**
 * Operator details disclosed on /contact.
 *
 * ECTA s43 requires an electronic-commerce provider to publish its legal name,
 * registration number and street address; POPIA s55 requires a named
 * Information Officer to receive access and deletion requests. Both are
 * rendered only when set, so an unfilled field degrades to a shorter page
 * rather than an empty heading — but shipping with them blank means the
 * disclosure obligation is still outstanding.
 */
export const BUSINESS = {
  /** Registered company name, or your full name if trading as a sole proprietor. */
  legalName: "",
  /** CIPC registration number. Omit if trading as a sole proprietor. */
  registrationNumber: "",
  /** Street address — a postal box does not satisfy ECTA s43. */
  address: "",
  /** POPIA s55 Information Officer. Usually the owner for a business this size. */
  informationOfficer: "",
  /**
   * The longest an EMAILED account-deletion request takes to complete, in days,
   * counted from when the request is confirmed to come from the account's
   * owner (/delete-account, Option 2). An owner decision: leave null until you
   * commit to a number you can always meet. /delete-account shows it only
   * when set. In-app deletion is immediate and doesn't use this.
   */
  deletionRequestDays: null as number | null,
} as const;
