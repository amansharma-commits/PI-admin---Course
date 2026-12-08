/**
 * Course Management (LMS) domain model - aligned with BRD v1.1.
 *
 * Course Settings (how a course behaves) and Course Builder (what is in it)
 * are separate workspaces under the Course Overview. Everything about the
 * structure and the learning rules is data; the unlock and certificate rules
 * are derived from that data (see services/course/rules.ts).
 */

export type Audience = 'special_educator' | 'teacher' | 'parent';
export type CourseStatus = 'draft' | 'published' | 'archived';

export const AUDIENCES: { id: Audience; name: string }[] = [
  { id: 'special_educator', name: 'Special Educator' },
  { id: 'teacher', name: 'Teacher' },
  { id: 'parent', name: 'Parent' },
];

export const COURSE_STATUSES: { id: CourseStatus; name: string }[] = [
  { id: 'draft', name: 'Draft' },
  { id: 'published', name: 'Published' },
  { id: 'archived', name: 'Archived' },
];

export const COURSE_CATEGORIES: { id: string; name: string }[] = [
  { id: 'inclusive-education', name: 'Inclusive Education' },
  { id: 'early-identification', name: 'Early Identification' },
  { id: 'classroom-strategies', name: 'Classroom Strategies' },
  { id: 'parent-engagement', name: 'Parent Engagement' },
  { id: 'assistive-technology', name: 'Assistive Technology' },
  { id: 'professional-development', name: 'Professional Development' },
];

/* --- Content ------------------------------------------------------------ */

export type VideoSource = 'upload' | 'embed' | 'url';

export type ContentBlock =
  | { id: string; type: 'rich_text'; html: string }
  | { id: string; type: 'image'; url: string; alt: string; caption: string }
  | {
      id: string;
      type: 'video';
      source: VideoSource;
      url: string;
      fileName: string;
      caption: string;
    }
  | {
      id: string;
      type: 'file';
      fileKind: 'pdf' | 'document';
      title: string;
      fileName: string;
      sizeLabel: string;
      url: string;
      downloadable: boolean;
    };

export type ContentBlockType = ContentBlock['type'];

export type PageKind = 'content' | 'video';

export interface ContentPage {
  id: string;
  title: string;
  kind: PageKind;
  blocks: ContentBlock[];
}

/* --- Assessments (quizzes) ------------------------------------------------ */

export type AssessmentKind = 'pre' | 'chapter' | 'module_post' | 'final';

/** Learner-facing names. */
export const ASSESSMENT_KIND_LABEL: Record<AssessmentKind, string> = {
  pre: 'Starting quiz',
  chapter: 'Chapter quiz',
  module_post: 'Module quiz',
  final: 'Final exam',
};

export type QuestionType = 'single' | 'multiple' | 'true_false' | 'yes_no' | 'short_answer' | 'long_answer';

export const QUESTION_TYPE_LABEL: Record<QuestionType, string> = {
  single: 'Multiple choice (one answer)',
  multiple: 'Multiple select (several answers)',
  true_false: 'True / False',
  yes_no: 'Yes / No',
  short_answer: 'Short written answer',
  long_answer: 'Long written answer',
};

/** Written answers are read and marked by an admin; they are not scored automatically. */
export const WRITTEN_TYPES: QuestionType[] = ['short_answer', 'long_answer'];

export interface AnswerOption {
  id: string;
  text: string;
  correct: boolean;
}

export interface Question {
  id: string;
  type: QuestionType;
  text: string;
  options: AnswerOption[];
  marks: number;
  explanation: string;
}

export type ShowAnswersPolicy = 'never' | 'after_submit' | 'after_pass' | 'after_last_attempt';
export type RetakeCondition = 'after_fail' | 'any_time' | 'after_delay';

export interface Assessment {
  id: string;
  kind: AssessmentKind;
  title: string;
  instructions: string;
  questions: Question[];
  passingPercent: number;
  /** 0 = no time limit. */
  timeLimitMinutes: number;
  randomizeQuestions: boolean;
  randomizeOptions: boolean;
  showCorrectAnswers: ShowAnswersPolicy;
  feedback: {
    passMessage: string;
    failMessage: string;
    showQuestionFeedback: boolean;
  };
  /** null = unlimited attempts. */
  maxAttempts: number | null;
  retake: RetakeCondition;
  retryDelayHours: number;
}

/* --- Feedback (optional, never affects progress, scores or certificates) ---- */

export type FeedbackQuestionType = 'rating' | 'single' | 'yes_no' | 'short_text' | 'long_text';

export const FEEDBACK_TYPE_LABEL: Record<FeedbackQuestionType, string> = {
  rating: 'Rating (1–5 stars)',
  single: 'Choose one',
  yes_no: 'Yes / No',
  short_text: 'Short text',
  long_text: 'Long text',
};

export interface FeedbackQuestion {
  id: string;
  type: FeedbackQuestionType;
  text: string;
  /** Only used by "Choose one". */
  options: string[];
}

export interface FeedbackForm {
  enabled: boolean;
  title: string;
  intro: string;
  questions: FeedbackQuestion[];
}

/** Which feedback form: the whole course, a module, or a chapter. */
export type FeedbackOwner = { kind: 'course' } | { kind: 'module'; moduleId: string } | { kind: 'chapter'; chapterId: string };

/* --- Structure ---------------------------------------------------------- */

export interface ChapterSettings {
  /** Required chapters count toward module completion; optional ones do not. */
  required: boolean;
  estimatedMinutes: number;
  /** When on, the chapter quiz must be passed before the chapter counts as complete. */
  quizMustPass: boolean;
}

export interface Chapter {
  id: string;
  title: string;
  summary: string;
  pages: ContentPage[];
  assessment: Assessment | null;
  feedback: FeedbackForm | null;
  settings: ChapterSettings;
}

/**
 * How a module's certificate is decided. BR-015: with no module quiz the admin
 * must choose explicitly, so new modules start as 'unset'.
 */
export type ModuleCertRule = 'unset' | 'none' | 'on_completion' | 'on_pass';

export const MODULE_CERT_RULE_LABEL: Record<ModuleCertRule, string> = {
  unset: 'Not chosen yet',
  none: 'No certificate',
  on_completion: 'Certificate when the module is completed',
  on_pass: 'Certificate when the module quiz is passed',
};

export interface ModuleSettings {
  /** Required modules gate course completion and the final exam. */
  required: boolean;
  /** Used when module unlocking is manual. */
  adminUnlocked: boolean;
  certificateRule: ModuleCertRule;
}

export interface CourseModule {
  id: string;
  title: string;
  description: string;
  chapters: Chapter[];
  /** null = this module has no quiz (BRD 6.7 "disabled" path). */
  postAssessment: Assessment | null;
  feedback: FeedbackForm | null;
  settings: ModuleSettings;
}

export interface CourseIntroduction {
  title: string;
  bodyHtml: string;
  overview: string;
  objectives: string[];
  outcomes: string[];
  durationLabel: string;
  resources: string[];
  media: { kind: 'none' | 'image' | 'video'; url: string; fileName: string };
}

/* --- Progression -------------------------------------------------------- */

/** 'optional' = diagnostic: taken for information and never blocks Module 1. */
export type PreAssessmentMode = 'disabled' | 'optional' | 'required';
/** BRD 6.7: sequential progression, free navigation, or manual unlock. */
export type ModuleUnlockMode = 'sequential' | 'free' | 'manual';
export type ModuleCompletionMode = 'all_chapters' | 'required_chapters';
export type ChapterNavigation = 'sequential' | 'free';
export type FinalAvailability = 'after_required_modules' | 'after_all_modules' | 'always';

export type RuleCondition =
  | { id: string; type: 'module_completed'; moduleId: string }
  | {
      id: string;
      type: 'assessment_score';
      assessmentId: string;
      operator: '>=' | '>';
      value: number;
    };

export type RuleAction =
  | { id: string; type: 'mark_module_passed'; moduleId: string }
  | { id: string; type: 'issue_module_certificate'; moduleId: string }
  | { id: string; type: 'unlock_module'; moduleId: string };

/** Derived from the settings above on every change - never edited by hand. */
export interface ProgressionRule {
  id: string;
  name: string;
  enabled: boolean;
  conditions: RuleCondition[];
  actions: RuleAction[];
}

export interface ProgressionSettings {
  preAssessment: PreAssessmentMode;
  preAssessmentMustPass: boolean;
  finalAvailability: FinalAvailability;
  completion: {
    requireAllRequiredModules: boolean;
    requireFinalAssessmentPass: boolean;
  };
  moduleUnlock: ModuleUnlockMode;
  moduleCompletion: ModuleCompletionMode;
  chapterNavigation: ChapterNavigation;
  rules: ProgressionRule[];
}

/* --- Certificates ------------------------------------------------------- */

export type CertificateStyle = 'classic' | 'modern' | 'minimal';

export interface CertificateTemplate {
  style: CertificateStyle;
  accent: string;
  backgroundUrl: string;
  backgroundName: string;
}

export interface ModuleCertificateSettings {
  enabled: boolean;
  template: CertificateTemplate;
  title: string;
  description: string;
  showLearnerName: boolean;
  showModuleName: boolean;
  showCompletionDate: boolean;
  showCertificateId: boolean;
  idPrefix: string;
}

export interface CertificateBand {
  id: string;
  name: string;
  /** Inclusive whole-number bounds, 0-100. */
  minScore: number;
  maxScore: number;
  outcome: 'fail' | 'certificate';
  description: string;
  template: CertificateTemplate;
  /** Holders of this band may retake to move up a band. */
  allowUpgrade: boolean;
}

export interface FinalCertificateSettings {
  enabled: boolean;
  bands: CertificateBand[];
  /** BRD: one additional opportunity to upgrade. */
  upgradeAttempts: number;
  /** Days a learner has to use upgrade attempts. null = no time limit (open decision in BRD §15). */
  upgradeWindowDays: number | null;
  /** Attempts allowed while still below the passing band. null = unlimited. */
  maxFailRetakes: number | null;
  idPrefix: string;
}

export interface CertificateSettings {
  module: ModuleCertificateSettings;
  final: FinalCertificateSettings;
}

/* --- Access ------------------------------------------------------------- */

export type EnrollmentMode = 'open' | 'admin_assigned';
export type CourseVisibility = 'listed' | 'audience_only' | 'hidden';

export interface AudienceAccess {
  audience: Audience;
  enrollment: EnrollmentMode;
  mandatory: boolean;
  certificateEligible: boolean;
}

export interface AccessSettings {
  startDate: string;
  endDate: string;
  enrollmentOpen: boolean;
  enrollmentStart: string;
  enrollmentEnd: string;
  active: boolean;
  enrollmentMode: EnrollmentMode;
  roleBased: boolean;
  visibility: CourseVisibility;
  audienceAccess: AudienceAccess[];
}

/* --- Course ------------------------------------------------------------- */

export interface HistoryEntry {
  id: string;
  at: string;
  summary: string;
}

/** The version learners see: everything except the version metadata itself. */
export type LiveSnapshot = Omit<Course, 'liveSnapshot' | 'history'>;

export interface Course {
  id: string;
  name: string;
  description: string;
  thumbnail: string;
  category: string;
  durationMinutes: number;
  objectives: string[];
  /** Free-text requirements, e.g. "Completed orientation". */
  prerequisites: string[];
  /** Other courses that must be completed first (BRD 6.9). */
  prerequisiteCourseIds: string[];
  audiences: Audience[];
  status: CourseStatus;
  createdAt: string;
  updatedAt: string;
  introduction: CourseIntroduction;
  preAssessment: Assessment | null;
  modules: CourseModule[];
  finalAssessment: Assessment | null;
  /** Optional course-level feedback (BRD FR-029). */
  feedback: FeedbackForm | null;
  progression: ProgressionSettings;
  certificates: CertificateSettings;
  access: AccessSettings;
  /** Version number of the last publish. 0 = never published. */
  version: number;
  publishedAt: string | null;
  /** The published version learners see while the working copy has unpublished changes. */
  liveSnapshot: LiveSnapshot | null;
  history: HistoryEntry[];
}
