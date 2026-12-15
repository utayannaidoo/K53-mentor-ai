// ─────────────────────────────────────────────────────────────
// K53 Mentor AI — domain model
// Single source of truth for the shapes used across UI, store and API.
// These mirror the Supabase schema in /supabase/migrations.
// ─────────────────────────────────────────────────────────────

/** SA vehicle / licence codes. A1 = light motorcycle (≤125cc), A = motorcycle. */
export type VehicleCode = "8" | "10" | "14" | "A1" | "A";

/** What the learner is working toward. */
export type LicenceGoal = "learners" | "drivers" | "both";

/** Test scope a piece of content belongs to. */
export type Scope = "learners" | "drivers";

/** The seven diagnostic categories. */
export type CategoryId =
  | "signs"
  | "rules"
  | "controls"
  | "intersections"
  | "parking"
  | "following_distance"
  | "hazard_awareness";

export type SubscriptionTier = "free" | "premium" | "premium_plus";

export type Difficulty = 1 | 2 | 3;

/** Keys for the inline SVG road-sign glyphs. */
export type SignKey =
  | "stop"
  | "yield"
  | "no_entry"
  | "no_overtaking"
  | "speed_60"
  | "speed_120"
  | "pedestrian"
  | "traffic_circle"
  | "t_junction"
  | "robot"
  | "railway"
  | "no_stopping";

/** Top-level groupings of the official SA road-sign catalogue. */
export type SignCategory =
  | "regulatory"
  | "warning"
  | "information"
  | "guidance"
  | "marking";

/**
 * A real road sign extracted from the official K53 manual. Images live under
 * /public/signs and are produced by scripts/extract_signs.py.
 */
export interface RoadSign {
  id: string;
  category: SignCategory;
  subcategory: string;
  name: string;
  meaning: string;
  /** Public path to the rendered PNG, e.g. "/signs/regulatory/regulatory-006-01.png". */
  image: string;
  page: number;
}

export interface Category {
  id: CategoryId;
  name: string;
  short: string;
  description: string;
  scope: Scope;
  /** lucide-react icon name handled by CategoryIcon. */
  icon: string;
}

export interface Question {
  id: string;
  categoryId: CategoryId;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  difficulty: Difficulty;
  scope: Scope;
  sign?: SignKey;
  /** Real road-sign image path (preferred over `sign` glyph). */
  image?: string;
  /**
   * Show the image large enough to read fine print on the sign.
   *
   * Set this when answering requires reading the sign itself — a qualifier
   * plate's times, distance or vehicle class. The default 80px thumbnail
   * renders those at roughly 14% of full size, which makes the question
   * unanswerable rather than merely hard.
   */
  imageDetail?: boolean;
  /** Vehicle codes this item is specific to. Omitted = applies to all codes. */
  codes?: VehicleCode[];
  /**
   * Item-level provenance override (e.g. an exact regulation). When absent,
   * the category-level source from lib/content/provenance.ts applies.
   */
  source?: string;
}

export interface Flashcard {
  id: string;
  categoryId: CategoryId;
  front: string;
  back: string;
  difficulty: Difficulty;
  sign?: SignKey;
  /** Real road-sign image path (preferred over `sign` glyph). */
  image?: string;
  /** Vehicle codes this item is specific to. Omitted = applies to all codes. */
  codes?: VehicleCode[];
  /**
   * Omitted = `"learners"`, which is what almost every card is.
   *
   * Optional rather than required, unlike `Question.scope`: tagging all 974
   * cards to mark 29 of them would bury the ones that matter in a diff nobody
   * could review. `tests/learners-scope.test.ts` is what actually holds the
   * line — it fails on a card that reads as yard- or road-test material and is
   * not tagged `"drivers"`.
   */
  scope?: Scope;
}

export interface ScenarioChoice {
  id: string;
  text: string;
  correct: boolean;
  consequence: string;
}

export interface Scenario {
  id: string;
  categoryId: CategoryId;
  title: string;
  situation: string;
  prompt: string;
  choices: ScenarioChoice[];
  debrief: string;
  sign?: SignKey;
  /** Real road-sign image path (preferred over `sign` glyph). */
  image?: string;
  /** Vehicle codes this item is specific to. Omitted = applies to all codes. */
  codes?: VehicleCode[];
}

export interface DriverStep {
  n: number;
  title: string;
  instruction: string;
  tip?: string;
}

export interface DriverModule {
  id: string;
  name: string;
  summary: string;
  difficulty: Difficulty;
  estMinutes: number;
  steps: DriverStep[];
  commonFaults: string[];
  /** Which vehicle group the module is for. Omitted = car. */
  group?: "car" | "motorcycle" | "heavy";
}

// ── Spaced repetition ────────────────────────────────────────

export type SrsRating = "again" | "hard" | "good" | "easy";

export interface CardState {
  cardId: string;
  reps: number;
  lapses: number;
  ease: number; // SM-2 ease factor (>= 1.3)
  intervalDays: number;
  due: string; // ISO date
  lastReviewed: string | null;
  mastery: number; // derived 0–100
  /**
   * The interval this card was on when it last lapsed.
   *
   * Plain SM-2 sends a lapsed card back to a one-day interval no matter how
   * well established it was, so one bad morning costs two months of schedule.
   * Keeping the old interval lets relearning return to a fraction of it
   * instead. Cleared once the card is back on schedule; absent on cards that
   * have never lapsed.
   */
  lapsedFrom?: number;
}

// ── User progress ────────────────────────────────────────────

export type StudyContext = "diagnostic" | "practice" | "mock";

export interface QuestionAttempt {
  id: string;
  questionId: string;
  categoryId: CategoryId;
  correct: boolean;
  selectedIndex: number;
  at: string;
  context: StudyContext;
  /**
   * Milliseconds from the question appearing to the answer being tapped.
   *
   * The cheapest confidence signal there is: fast+correct reads as mastered,
   * slow+correct as fragile, fast+wrong as a genuine misconception rather than
   * carelessness. Optional — attempts recorded before this existed have no
   * timing, and every reader treats it as unknown.
   */
  ms?: number;
}

export interface CategoryScore {
  correct: number;
  total: number;
  score: number; // 0–100
}

export interface DiagnosticResult {
  id: string;
  at: string;
  readiness: number; // 0–100
  passProbability: number; // 0–100
  total: number;
  correct: number;
  perCategory: Partial<Record<CategoryId, CategoryScore>>;
  weakCategories: CategoryId[];
  strongCategories: CategoryId[];
}

export interface ScenarioAttempt {
  id: string;
  scenarioId: string;
  categoryId: CategoryId;
  choiceId: string;
  correct: boolean;
  at: string;
}

export interface MockExamAttempt {
  id: string;
  at: string;
  score: number; // correct count
  total: number;
  passed: boolean;
  perCategory: Partial<Record<CategoryId, CategoryScore>>;
  durationSeconds: number;
  /** True for the 15-question mini mock — counted separately from full mocks. */
  mini?: boolean;
  /** Set for single-section drills — counted under their own allowance. */
  drill?: "controls" | "signs" | "rules";
}

export type SessionType =
  | "diagnostic"
  | "flashcards"
  | "questions"
  | "scenarios"
  | "mock"
  | "tutor"
  | "driver";

export interface StudySession {
  id: string;
  type: SessionType;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
}

export interface Streak {
  current: number;
  longest: number;
  lastStudyDate: string | null; // yyyy-mm-dd
  freezesRemaining: number;
  freezeRefreshedWeek: string | null;
  /**
   * Freeze-regains already spent inside the CURRENT run. One regain per run:
   * without this the weekly allowance refill let a learner bridge a missed
   * day every week forever, so a "streak" could survive on one session a
   * week. Reset to 0 when the run ends (see `resolveStreak` / `touchStreak`).
   */
  regainsUsed: number;
}

export interface Profile {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

/**
 * Which of the two real tests an outcome belongs to.
 *
 * Note that `OnboardingData.testDate` is not always the learner's: when `goal`
 * is "drivers" it holds the driver's test, and `driversTestDate` is only
 * populated for "both". `bookedTests()` in `lib/licence/test-day.ts` is the one
 * place that resolves this, and everything downstream takes a `TestKind`.
 */
export type TestKind = "learners" | "drivers";

/** The learner's self-reported result at one of the real tests. */
export interface LicenceResult {
  result: "passed" | "failed";
  /** When they told us. */
  at: string;
  /**
   * The booked date this answers. Kept so a re-booked test asks again rather
   * than treating one answer as final for every attempt a learner ever makes.
   */
  testDate: string;
}

export type ConfidenceLevel = 1 | 2 | 3 | 4 | 5;
export type KnowledgeLevel = "beginner" | "some" | "confident";
export type StudyFrequency = "casual" | "steady" | "intense";

export interface OnboardingData {
  goal: LicenceGoal;
  vehicleCode: VehicleCode;
  testDate: string | null; // ISO date or null ("not booked") — the learner's test date, or the only test date when goal isn't "both"
  driversTestDate: string | null; // ISO date or null — only meaningful when goal === "both"
  // The next three are null when never asked — current onboarding skips them,
  // and a stored default would masquerade as the learner's own answer.
  confidence: ConfidenceLevel | null;
  worryCategories: CategoryId[]; // self-reported weak spots, asked before any diagnostic data exists
  knowledgeLevel: KnowledgeLevel | null;
  studyFrequency: StudyFrequency | null;
  priorAttempts: number;
  completedAt: string;
}

export interface TutorMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
  model?: string;
  /** Which provider wrote an assistant reply (x-tutor-provider), for reports. */
  provider?: string;
}

export interface TutorThread {
  id: string;
  title: string;
  contextLabel: string | null; // e.g. "Question · Following distance"
  contextQuestionId: string | null;
  messages: TutorMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface DailyUsage {
  date: string; // yyyy-mm-dd
  flashcards: number;
  questions: number;
  tutor: number;
  scenarios: number;
}

/** The complete persisted user blob (localStorage in demo, Supabase rows in prod). */
export interface UserState {
  version: number;
  profile: Profile | null;
  /**
   * Email of the account this browser-store belongs to (demo mode). Signing in
   * with a different email starts from a clean slate instead of inheriting the
   * previous account's tier, track and progress. Survives sign-out (profile is
   * cleared, this isn't) so the same person logging back in keeps their data.
   */
  ownerEmail: string | null;
  onboarding: OnboardingData | null;
  tier: SubscriptionTier;
  hasEverPaid: boolean;
  diagnostics: DiagnosticResult[];
  cardStates: Record<string, CardState>;
  attempts: QuestionAttempt[];
  scenarioAttempts: ScenarioAttempt[];
  mockExams: MockExamAttempt[];
  sessions: StudySession[];
  streak: Streak;
  driverProgress: Record<string, number[]>; // moduleId -> completed step numbers
  tutorThreads: TutorThread[];
  dailyUsage: Record<string, DailyUsage>;
  readinessHistory: { date: string; readiness: number }[];
  /** Confidence Points — difficulty-weighted, retention-proving score (src/lib/engagement.ts). */
  cp: number;
  /** Highest Driver Rank index ever reached — monotonic, never regresses. */
  rankAchieved: number;
  /**
   * Rank index of an unseen rank-up celebration. Ephemeral like
   * pendingAchievements — banked into `rankAchieved` when queued, stripped by
   * saveState — so a seen celebration can never re-fire.
   */
  pendingRankUp: number | null;
  /**
   * Highest tier index ever earned per achievement id — monotonic, never
   * regresses (src/lib/achievements.ts). Unlike a mastery stamp, which is
   * derived live and un-earns itself when competence dips, this is a record of
   * what happened, so it is banked rather than recomputed.
   */
  achievements: Record<string, number>;
  /**
   * Unseen achievement unlocks, cleared on acknowledgement. Deliberately
   * ephemeral — stripped by saveState and emptied by loadState — because every
   * entry is banked into `achievements` the moment it is queued, so a queue
   * that outlives the session can only re-show something already earned.
   */
  pendingAchievements: { id: string; tier: number }[];
  /** Day (yyyy-mm-dd) the daily plan-complete CP bonus was last granted. */
  planBonusDate: string | null;
  /** Whether the post-signup guided first session has been completed/skipped. */
  guidedDone: boolean;
  /**
   * Whether the opt-in first-run navigator has been completed or dismissed.
   * Existing learners start at true so a new release never interrupts a study
   * session they have already learned to navigate; onboarding explicitly arms
   * it for newly completed accounts.
   */
  firstRunTourDone: boolean;
  /** Snapshot from the previous app open — powers the "while you were away" diff. */
  lastSeen: { at: string; readiness: number } | null;
  /** Unacknowledged comeback summary after a 3+ day gap, cleared on dismiss. */
  pendingComeback: {
    daysAway: number;
    readinessThen: number;
    readinessNow: number;
    dueCards: number;
  } | null;
  /**
   * How each real test went, in the learner's own words.
   *
   * The final rank is reserved for the real thing and cannot be reached through
   * any in-app gate (see LICENCE_RANK_INDEX), so this is the only thing that
   * grants it. Asked once a booked date has arrived — see
   * `src/lib/licence/test-day.ts`. Keyed by test because someone studying for
   * both sits two of them, months apart, and one answer must never stand in
   * for the other.
   */
  licence: Partial<Record<TestKind, LicenceResult>>;
  /** yyyy-mm-dd each test's question was last put off ("not written yet"). */
  licenceDeferredOn: Partial<Record<TestKind, string>>;
  /** When the diagnostic was skipped (ISO instant) — lets the app prompt later without re-gating. */
  diagnosticSkippedAt: string | null;
}
