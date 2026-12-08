import type { Assessment, Audience, Course, CourseStatus, FeedbackOwner, Question } from '../../types/course';
import { AUDIENCES, COURSE_CATEGORIES, COURSE_STATUSES, WRITTEN_TYPES } from '../../types/course';
import { validateBands } from './certificateRules';
import { assessmentLabel, progressionWarnings } from './progressionEngine';
import { htmlTextLength } from './sanitizeHtml';
import { allFeedback } from './feedback';

/* --- Formatting ---------------------------------------------------------- */

export function formatDuration(minutes: number): string {
  if (!minutes) return '—';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

export function audienceName(audience: Audience): string {
  return AUDIENCES.find((a) => a.id === audience)?.name ?? audience;
}

export function statusName(status: CourseStatus): string {
  return COURSE_STATUSES.find((s) => s.id === status)?.name ?? status;
}

export function categoryName(id: string): string {
  return COURSE_CATEGORIES.find((c) => c.id === id)?.name ?? (id || '—');
}

export function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function chapterCount(course: Course): number {
  return course.modules.reduce((sum, module) => sum + module.chapters.length, 0);
}

export function assessmentMarks(assessment: Assessment): number {
  return assessment.questions.reduce((sum, question) => sum + (question.marks || 0), 0);
}

/* --- Course details ---------------------------------------------------------- */

export interface DetailsErrors {
  name?: string;
  description?: string;
  category?: string;
  durationMinutes?: string;
  audiences?: string;
}

export function validateDetails(course: Course): DetailsErrors {
  const errors: DetailsErrors = {};
  if (!course.name.trim()) errors.name = 'Enter a course name.';
  else if (course.name.trim().length < 3) errors.name = 'Course name must be at least 3 characters.';
  if (!course.description.trim()) errors.description = 'Enter a short description learners will see.';
  if (!course.category) errors.category = 'Select a category.';
  if (!course.durationMinutes || course.durationMinutes <= 0) errors.durationMinutes = 'Enter the expected duration.';
  if (course.audiences.length === 0) errors.audiences = 'Select at least one target audience.';
  return errors;
}

/* --- Questions ---------------------------------------------------------------- */

export function questionProblems(question: Question): string[] {
  const problems: string[] = [];
  if (!question.text.trim()) problems.push('The question text is empty.');
  if (!(question.marks > 0)) problems.push('Marks must be more than 0.');
  if (WRITTEN_TYPES.includes(question.type)) return problems;
  if (question.options.some((option) => !option.text.trim())) problems.push('Every answer needs text.');
  if (question.options.length < 2) problems.push('Add at least two answers.');
  const correct = question.options.filter((option) => option.correct).length;
  if (correct === 0) problems.push('Mark the correct answer.');
  if (question.type !== 'multiple' && correct > 1) problems.push('Only one answer can be correct.');
  return problems;
}

/* --- Publishing checks (BRD 6.10, BR-001..BR-022) ------------------------------ */

/** Overview areas: the four settings sections and the course builder. */
export type IssueArea = 'basics' | 'content' | 'path' | 'certificates' | 'publish';

export interface CourseIssue {
  id: string;
  /** error blocks publishing; warning is a suggestion only. */
  severity: 'error' | 'warning';
  area: IssueArea;
  message: string;
  /** Where to fix it, relative to the course root. */
  to?: string;
}

function assessmentIssues(course: Course, assessment: Assessment, required: boolean, to: string): CourseIssue[] {
  const label = assessmentLabel(course, assessment.id);
  const issues: CourseIssue[] = [];
  if (assessment.questions.length === 0) {
    if (required) issues.push({ id: `${assessment.id}-empty`, severity: 'error', area: 'content', message: `${label} has no questions yet.`, to });
    return issues;
  }
  const broken = assessment.questions.filter((q) => questionProblems(q).length > 0).length;
  if (broken) {
    issues.push({ id: `${assessment.id}-broken`, severity: 'error', area: 'content', message: `${label}: ${broken} question(s) are incomplete.`, to });
  }
  if (assessment.passingPercent < 0 || assessment.passingPercent > 100) {
    issues.push({ id: `${assessment.id}-pass`, severity: 'error', area: 'content', message: `${label}: pass mark must be 0–100%.`, to });
  }
  return issues;
}

function feedbackIssues(course: Course): CourseIssue[] {
  return allFeedback(course)
    .filter((entry) => entry.form.enabled && entry.form.questions.length === 0)
    .map((entry) => ({
      id: `feedback-empty-${entry.label}`,
      severity: 'warning' as const,
      area: 'content' as const,
      message: `${entry.label}: feedback is switched on but has no questions, so learners will not see it.`,
      to: feedbackOwnerPath(entry.owner),
    }));
}

export function courseIssues(course: Course): CourseIssue[] {
  const issues: CourseIssue[] = [];

  // BR-001: title and audience.
  const details = validateDetails(course);
  Object.entries(details).forEach(([key, message]) => {
    if (message) issues.push({ id: `details-${key}`, severity: 'error', area: 'basics', message, to: 'settings/general' });
  });

  // BR-002: the course introduction is required and must be valid.
  if (!course.introduction.title.trim()) {
    issues.push({ id: 'intro-title', severity: 'error', area: 'content', message: 'The welcome page needs a title.', to: 'builder/welcome' });
  }
  if (htmlTextLength(course.introduction.bodyHtml) === 0 && !course.introduction.overview.trim()) {
    issues.push({ id: 'intro-body', severity: 'error', area: 'content', message: 'The welcome page needs a message for learners.', to: 'builder/welcome' });
  }

  // BR-003, BR-004: at least one module; each required module needs a required chapter.
  if (course.modules.length === 0) {
    issues.push({ id: 'no-modules', severity: 'error', area: 'content', message: 'Add at least one module.', to: 'builder' });
  }
  course.modules.forEach((module, mi) => {
    const name = module.title.trim() || `Module ${mi + 1}`;
    if (!module.title.trim()) issues.push({ id: `${module.id}-title`, severity: 'error', area: 'content', message: `Module ${mi + 1} needs a title.`, to: 'builder' });
    if (module.chapters.length === 0) {
      issues.push({ id: `${module.id}-chapters`, severity: 'error', area: 'content', message: `${name} has no chapters.`, to: 'builder' });
    } else if (module.settings.required && !module.chapters.some((c) => c.settings.required)) {
      issues.push({ id: `${module.id}-req`, severity: 'error', area: 'content', message: `${name} needs at least one required chapter.`, to: 'builder' });
    }
    module.chapters.forEach((chapter) => {
      if (chapter.pages.length === 0) {
        issues.push({ id: `${chapter.id}-pages`, severity: 'error', area: 'content', message: `${chapter.title} has no pages.`, to: `builder/chapters/${chapter.id}` });
      }
      if (chapter.assessment) {
        issues.push(...assessmentIssues(course, chapter.assessment, chapter.settings.quizMustPass, `builder/assessments/${chapter.assessment.id}`));
      }
    });
    if (module.postAssessment) {
      issues.push(...assessmentIssues(course, module.postAssessment, false, `builder/assessments/${module.postAssessment.id}`));
    }
  });

  // Starting quiz and final exam.
  if (course.preAssessment && course.progression.preAssessment !== 'disabled') {
    issues.push(...assessmentIssues(course, course.preAssessment, course.progression.preAssessment === 'required', `builder/assessments/${course.preAssessment.id}`));
  }
  if (course.progression.preAssessment === 'required' && !course.preAssessment) {
    issues.push({ id: 'pre-missing', severity: 'error', area: 'path', message: 'The starting quiz must be passed, but there is no starting quiz.', to: 'settings/progression' });
  }
  if (course.finalAssessment) {
    issues.push(...assessmentIssues(course, course.finalAssessment, course.progression.completion.requireFinalAssessmentPass, `builder/assessments/${course.finalAssessment.id}`));
  }

  // BR-015: module certificates must be chosen explicitly.
  if (course.certificates.module.enabled) {
    course.modules.forEach((module, mi) => {
      const rule = module.settings.certificateRule;
      if (rule === 'unset') {
        issues.push({
          id: `${module.id}-cert-unset`,
          severity: 'error',
          area: 'certificates',
          message: `Module ${mi + 1} (${module.title || 'untitled'}) has no certificate rule. Choose one.`,
          to: 'settings/certificates',
        });
      }
      if (rule === 'on_pass' && !module.postAssessment) {
        issues.push({
          id: `${module.id}-cert-quiz`,
          severity: 'error',
          area: 'certificates',
          message: `Module ${mi + 1} gives a certificate for passing its quiz, but it has no quiz.`,
          to: 'settings/certificates',
        });
      }
    });
  }

  // BRD 6.8: a score-based course certificate needs a final exam and valid levels (BR-020).
  if (course.certificates.final.enabled) {
    if (!course.finalAssessment) {
      issues.push({ id: 'final-needed', severity: 'error', area: 'certificates', message: 'The course certificate is based on the final exam, but there is no final exam.', to: 'builder' });
    }
    const bands = validateBands(course.certificates.final.bands);
    if (!bands.valid) {
      issues.push({ id: 'bands', severity: 'error', area: 'certificates', message: 'Certificate levels need fixing.', to: 'settings/certificates' });
    }
  }

  // Feedback is optional, so it only produces suggestions.
  issues.push(...feedbackIssues(course));

  // Learning path suggestions.
  progressionWarnings(course).forEach((warning) =>
    issues.push({ id: `prog-${warning.id}`, severity: 'warning', area: 'path', message: warning.message, to: 'settings/progression' }),
  );

  // Availability.
  const { access } = course;
  if (access.startDate && access.endDate && access.endDate < access.startDate) {
    issues.push({ id: 'access-dates', severity: 'error', area: 'publish', message: 'The end date is before the start date.', to: 'settings/availability' });
  }
  if (access.enrollmentStart && access.enrollmentEnd && access.enrollmentEnd < access.enrollmentStart) {
    issues.push({ id: 'enroll-dates', severity: 'error', area: 'publish', message: 'Enrolment closes before it opens.', to: 'settings/availability' });
  }
  if (!access.active) {
    issues.push({ id: 'inactive', severity: 'warning', area: 'publish', message: 'The course is switched off, so learners will not see it after publishing.', to: 'settings/availability' });
  }

  return issues;
}

/** Route (relative to the course) of a feedback editor. */
export function feedbackOwnerPath(owner: FeedbackOwner): string {
  if (owner.kind === 'course') return 'builder/feedback/course';
  if (owner.kind === 'module') return `builder/feedback/module/${owner.moduleId}`;
  return `builder/feedback/chapter/${owner.chapterId}`;
}
