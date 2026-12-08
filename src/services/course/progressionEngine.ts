import type {
  Assessment,
  Chapter,
  Course,
  CourseModule,
  ProgressionRule,
  RuleAction,
  RuleCondition,
} from '../../types/course';
import type { FinalCertificateState, IssuedCertificate } from './certificateRules';
import { EMPTY_FINAL_STATE, makeCertificateId } from './certificateRules';

/* ==========================================================================
   Learner progress (simulated in the admin preview)
   ========================================================================== */

export interface AttemptRecord {
  score: number;
  passed: boolean;
  at: string;
}

export interface LearnerProgress {
  introSeen: boolean;
  completedPages: Record<string, true>;
  attempts: Record<string, AttemptRecord[]>;
  /** Modules opened by an admin (manual unlocking). */
  adminUnlocked: Record<string, true>;
  moduleCertificates: (IssuedCertificate & { moduleId: string })[];
  final: FinalCertificateState;
  /** Feedback is recorded separately from scores: submitted or skipped, never "incomplete". */
  feedback: Record<string, 'submitted' | 'skipped'>;
}

export function emptyProgress(): LearnerProgress {
  return {
    introSeen: false,
    completedPages: {},
    attempts: {},
    adminUnlocked: {},
    moduleCertificates: [],
    final: EMPTY_FINAL_STATE,
    feedback: {},
  };
}

/* ==========================================================================
   Helpers
   ========================================================================== */

export function allAssessments(course: Course): Assessment[] {
  const list: Assessment[] = [];
  if (course.preAssessment) list.push(course.preAssessment);
  for (const module of course.modules) {
    for (const chapter of module.chapters) if (chapter.assessment) list.push(chapter.assessment);
    if (module.postAssessment) list.push(module.postAssessment);
  }
  if (course.finalAssessment) list.push(course.finalAssessment);
  return list;
}

export function findAssessment(course: Course, assessmentId: string): Assessment | null {
  return allAssessments(course).find((assessment) => assessment.id === assessmentId) ?? null;
}

/** Human label for an assessment, including its place in the course. */
export function assessmentLabel(course: Course, assessmentId: string): string {
  if (course.preAssessment?.id === assessmentId) return 'Starting quiz';
  if (course.finalAssessment?.id === assessmentId) return 'Final exam';
  for (const module of course.modules) {
    if (module.postAssessment?.id === assessmentId) return `${module.title} quiz`;
    for (const chapter of module.chapters) {
      if (chapter.assessment?.id === assessmentId) return `${chapter.title} quiz`;
    }
  }
  return 'Deleted quiz';
}

export function bestScore(progress: LearnerProgress, assessmentId: string): number | null {
  const attempts = progress.attempts[assessmentId];
  if (!attempts?.length) return null;
  return Math.max(...attempts.map((attempt) => attempt.score));
}

export function hasPassed(progress: LearnerProgress, assessmentId: string): boolean {
  return (progress.attempts[assessmentId] ?? []).some((attempt) => attempt.passed);
}

/* ==========================================================================
   Assessment attempt eligibility (pre, chapter and module assessments).
   The final assessment uses the certificate engine instead.
   ========================================================================== */

export interface AssessmentEligibility {
  allowed: boolean;
  reason: string;
  /** ISO time when a delayed retry opens. */
  availableAt?: string;
}

export function assessmentEligibility(
  assessment: Assessment,
  progress: LearnerProgress,
  now = Date.now(),
): AssessmentEligibility {
  const attempts = progress.attempts[assessment.id] ?? [];
  if (attempts.length === 0) return { allowed: true, reason: 'Not attempted yet.' };

  const passed = attempts.some((attempt) => attempt.passed);
  if (assessment.maxAttempts !== null && attempts.length >= assessment.maxAttempts) {
    return { allowed: false, reason: `All ${assessment.maxAttempts} attempt(s) used.` };
  }
  if (assessment.retake === 'after_fail' && passed) {
    return { allowed: false, reason: 'Already passed. Retakes are only offered after a failed attempt.' };
  }
  const left = assessment.maxAttempts === null ? 'Unlimited attempts' : `${assessment.maxAttempts - attempts.length} attempt(s) left`;
  if (assessment.retake === 'after_delay' && assessment.retryDelayHours > 0) {
    const last = attempts[attempts.length - 1];
    const opensAt = last ? new Date(last.at).getTime() + assessment.retryDelayHours * 3_600_000 : now;
    if (opensAt > now) {
      return {
        allowed: false,
        reason: `Retry opens after a ${assessment.retryDelayHours} h wait. ${left}.`,
        availableAt: new Date(opensAt).toISOString(),
      };
    }
  }
  return { allowed: true, reason: `${left}.` };
}

/* ==========================================================================
   Course state evaluation
   ========================================================================== */

export type LockReason =
  | 'pre_assessment_required'
  | 'pre_assessment_not_passed'
  | 'awaiting_rule'
  | 'admin_locked'
  | 'previous_chapter'
  | 'previous_page'
  | 'modules_incomplete'
  | 'course_inactive';

export interface ChapterState {
  unlocked: boolean;
  lockReason: string | null;
  contentComplete: boolean;
  complete: boolean;
  pagesUnlocked: Record<string, boolean>;
}

export interface ModuleState {
  unlocked: boolean;
  lockReason: string | null;
  completed: boolean;
  passed: boolean;
  /** Satisfied = passed when a rule decides "passed", otherwise completed. */
  satisfied: boolean;
  certificateIssued: boolean;
  chapters: Record<string, ChapterState>;
  completedChapters: number;
}

export interface CourseState {
  preAssessmentGateOpen: boolean;
  gateMessage: string | null;
  modules: Record<string, ModuleState>;
  firedRuleIds: string[];
  finalAvailable: boolean;
  finalLockReason: string | null;
  courseComplete: boolean;
  /** Module certificates that rules have earned but progress does not yet hold. */
  pendingModuleCertificates: string[];
}

function chapterContentComplete(chapter: Chapter, progress: LearnerProgress): boolean {
  return chapter.pages.every((page) => progress.completedPages[page.id]);
}

function chapterComplete(_course: Course, chapter: Chapter, progress: LearnerProgress): boolean {
  if (!chapterContentComplete(chapter, progress)) return false;
  if (chapter.settings.quizMustPass && chapter.assessment && chapter.assessment.questions.length) {
    return hasPassed(progress, chapter.assessment.id);
  }
  return true;
}

function moduleCompleted(course: Course, module: CourseModule, progress: LearnerProgress): boolean {
  const counted =
    course.progression.moduleCompletion === 'required_chapters'
      ? module.chapters.filter((chapter) => chapter.settings.required)
      : module.chapters;
  // A module with nothing to complete is complete once it is opened.
  return counted.every((chapter) => chapterComplete(course, chapter, progress));
}

function conditionHolds(
  course: Course,
  condition: RuleCondition,
  progress: LearnerProgress,
): boolean {
  if (condition.type === 'module_completed') {
    const module = course.modules.find((m) => m.id === condition.moduleId);
    return module ? moduleCompleted(course, module, progress) : false;
  }
  const score = bestScore(progress, condition.assessmentId);
  if (score === null) return false;
  return condition.operator === '>=' ? score >= condition.value : score > condition.value;
}

/** Rules whose conditions currently hold. */
export function firedRules(course: Course, progress: LearnerProgress): ProgressionRule[] {
  return course.progression.rules.filter(
    (rule) =>
      rule.enabled &&
      rule.conditions.length > 0 &&
      rule.conditions.every((condition) => conditionHolds(course, condition, progress)),
  );
}

export function evaluateCourse(course: Course, progress: LearnerProgress): CourseState {
  const settings = course.progression;
  const pre = course.preAssessment;
  const preActive = settings.preAssessment !== 'disabled' && pre && pre.questions.length > 0;

  let gateOpen = true;
  let gateMessage: string | null = null;
  if (preActive && settings.preAssessment === 'required') {
    if (!progress.attempts[pre.id]?.length) {
      gateOpen = false;
      gateMessage = 'Complete the course pre-assessment to start the modules.';
    } else if (settings.preAssessmentMustPass && !hasPassed(progress, pre.id)) {
      gateOpen = false;
      gateMessage = `Score at least ${pre.passingPercent}% in the pre-assessment to start the modules.`;
    }
  }
  if (!course.access.active) {
    gateOpen = false;
    gateMessage = 'This course is inactive. Learners cannot open it.';
  }

  const fired = firedRules(course, progress);
  const actions: RuleAction[] = fired.flatMap((rule) => rule.actions);
  const has = (type: RuleAction['type'], moduleId: string) =>
    actions.some((action) => action.type === type && action.moduleId === moduleId);
  const modules: Record<string, ModuleState> = {};
  const pendingModuleCertificates: string[] = [];

  course.modules.forEach((module, index) => {
    let unlocked = gateOpen;
    let lockReason: string | null = gateOpen ? null : gateMessage;

    if (gateOpen) {
      switch (settings.moduleUnlock) {
        case 'free':
          break;
        case 'manual':
          unlocked = module.settings.adminUnlocked || Boolean(progress.adminUnlocked[module.id]);
          lockReason = unlocked ? null : 'Waiting for an administrator to open this module.';
          break;
        case 'sequential':
          if (index > 0 && !has('unlock_module', module.id)) {
            unlocked = false;
            const previous = course.modules[index - 1];
            lockReason = previous?.postAssessment
              ? `Complete ${previous.title} and pass its quiz to unlock.`
              : `Complete ${previous?.title ?? 'the previous module'} to unlock.`;
          }
          break;
      }
    }

    const completed = moduleCompleted(course, module, progress);
    // The "passed" rule is derived for every module: with a quiz it needs the pass mark, without one completion is enough.
    const passed = has('mark_module_passed', module.id);
    const satisfied = passed;
    const certificateEarned = course.certificates.module.enabled && has('issue_module_certificate', module.id);
    const certificateIssued = progress.moduleCertificates.some((c) => c.moduleId === module.id);
    if (certificateEarned && !certificateIssued) pendingModuleCertificates.push(module.id);

    const chapters: Record<string, ChapterState> = {};
    let completedChapters = 0;
    module.chapters.forEach((chapter, chapterIndex) => {
      const earlierRequired = module.chapters
        .slice(0, chapterIndex)
        .filter((c) => c.settings.required);
      const chapterUnlocked =
        unlocked &&
        (settings.chapterNavigation === 'free' ||
          earlierRequired.every((c) => chapterComplete(course, c, progress)));
      const complete = chapterComplete(course, chapter, progress);
      if (complete) completedChapters += 1;

      const pagesUnlocked: Record<string, boolean> = {};
      chapter.pages.forEach((page, pageIndex) => {
        const previous = chapter.pages[pageIndex - 1];
        pagesUnlocked[page.id] =
          chapterUnlocked &&
          (settings.chapterNavigation === 'free' || !previous || Boolean(progress.completedPages[previous.id]));
      });

      chapters[chapter.id] = {
        unlocked: chapterUnlocked,
        lockReason: !unlocked ? lockReason : chapterUnlocked ? null : 'Complete the previous required chapter first.',
        contentComplete: chapterContentComplete(chapter, progress),
        complete,
        pagesUnlocked,
      };
    });

    modules[module.id] = {
      unlocked,
      lockReason: unlocked ? null : lockReason,
      completed,
      passed,
      satisfied,
      certificateIssued,
      chapters,
      completedChapters,
    };
  });

  // Final assessment availability.
  const required = course.modules.filter((m) => m.settings.required);
  const requiredDone = required.every((m) => modules[m.id]?.satisfied);
  const allDone = course.modules.every((m) => modules[m.id]?.satisfied);
  let finalAvailable = gateOpen && Boolean(course.finalAssessment?.questions.length);
  let finalLockReason: string | null = null;
  if (!course.finalAssessment || !course.finalAssessment.questions.length) {
    finalLockReason = 'No final assessment is configured.';
  } else if (!gateOpen) {
    finalLockReason = gateMessage;
  } else if (settings.finalAvailability === 'after_required_modules' && !requiredDone) {
    finalAvailable = false;
    finalLockReason = 'Complete all required modules to unlock the final assessment.';
  } else if (settings.finalAvailability === 'after_all_modules' && !allDone) {
    finalAvailable = false;
    finalLockReason = 'Complete every module to unlock the final assessment.';
  }

  const hasFinal = Boolean(course.finalAssessment?.questions.length);
  const courseComplete =
    (!settings.completion.requireAllRequiredModules || requiredDone) &&
    (!settings.completion.requireFinalAssessmentPass || !hasFinal || progress.final.earnedBandId !== null);

  return {
    preAssessmentGateOpen: gateOpen,
    gateMessage,
    modules,
    firedRuleIds: fired.map((rule) => rule.id),
    finalAvailable,
    finalLockReason,
    courseComplete,
    pendingModuleCertificates,
  };
}

/**
 * Issues module certificates that rules have earned, once per module.
 * Returns the same object when nothing changes.
 */
export function issuePendingModuleCertificates(
  course: Course,
  progress: LearnerProgress,
): LearnerProgress {
  const state = evaluateCourse(course, progress);
  if (state.pendingModuleCertificates.length === 0) return progress;
  const now = new Date().toISOString();
  const issued = state.pendingModuleCertificates
    .filter((moduleId) => !progress.moduleCertificates.some((c) => c.moduleId === moduleId))
    .map((moduleId) => {
      const module = course.modules.find((m) => m.id === moduleId);
      const score = module?.postAssessment ? bestScore(progress, module.postAssessment.id) ?? 100 : 100;
      return {
        moduleId,
        certificateId: makeCertificateId(course.certificates.module.idPrefix),
        bandId: '',
        bandName: course.certificates.module.title,
        score,
        issuedAt: now,
      };
    });
  return { ...progress, moduleCertificates: [...progress.moduleCertificates, ...issued] };
}

/* ==========================================================================
   Configuration warnings (shown on the progression screen)
   ========================================================================== */

export interface ProgressionWarning {
  id: string;
  message: string;
}

export function progressionWarnings(course: Course): ProgressionWarning[] {
  const warnings: ProgressionWarning[] = [];
  const settings = course.progression;

  if (settings.moduleUnlock === 'manual' && course.modules.length > 0 && course.modules.every((m) => !m.settings.adminUnlocked)) {
    warnings.push({ id: 'manual-none', message: 'Modules open manually, but none is open yet. Learners will only see the first module locked.' });
  }
  if (settings.preAssessment === 'required' && !course.preAssessment?.questions.length) {
    warnings.push({ id: 'pre-empty', message: 'The starting quiz must be passed, but it has no questions yet.' });
  }
  if (settings.completion.requireFinalAssessmentPass && !course.finalAssessment?.questions.length) {
    warnings.push({ id: 'final-empty', message: 'Finishing the course needs the final exam, but it has no questions yet.' });
  }
  return warnings;
}
