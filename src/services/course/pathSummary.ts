import type { Assessment, Course } from '../../types/course';
import { allAssessments } from './progressionEngine';

/** Module and chapter quizzes - the ones the course-wide pass mark controls. */
export function regularQuizzes(course: Course): Assessment[] {
  return allAssessments(course).filter((a) => a.kind === 'module_post' || a.kind === 'chapter');
}

/** The value every quiz shares, or null when quizzes differ (or there are none). */
export function sharedValue<T>(values: T[]): T | null {
  if (values.length === 0) return null;
  const first = values[0] as T;
  return values.every((value) => value === first) ? first : null;
}

/** Plain-language sentences describing what a learner experiences (BRD 9). */
export function describePath(course: Course): string[] {
  const p = course.progression;
  const lines: string[] = [];

  if (p.preAssessment === 'optional' && course.preAssessment?.questions.length) {
    lines.push('Learners may take the starting quiz to see what they know. It never blocks Module 1.');
  } else if (p.preAssessment === 'required' && course.preAssessment?.questions.length) {
    lines.push(`Learners must pass the starting quiz (${course.preAssessment.passingPercent}%) before Module 1 opens.`);
  }

  switch (p.moduleUnlock) {
    case 'sequential': {
      const gated = course.modules.some((m) => m.postAssessment);
      lines.push(
        gated
          ? 'Modules open one after another. A module with a quiz needs that quiz passed before the next one opens.'
          : 'Modules open one after another. Finishing a module opens the next one.',
      );
      break;
    }
    case 'free':
      lines.push('Every module is open from the start, so learners choose their order.');
      break;
    case 'manual': {
      const open = course.modules.filter((m) => m.settings.adminUnlocked).length;
      lines.push(`An administrator opens each module. ${open} of ${course.modules.length} ${open === 1 ? 'is' : 'are'} open now.`);
      break;
    }
  }

  lines.push(
    p.chapterNavigation === 'sequential'
      ? 'Inside a module, chapters open in order. Learners can always go back to chapters they have finished.'
      : 'Inside an open module, learners can open any chapter.',
  );

  if (course.modules.some((m) => m.chapters.some((c) => c.settings.quizMustPass && c.assessment))) {
    lines.push('Some chapters count as finished only after their quiz is passed.');
  }

  const certificates = course.modules.filter((m) => m.settings.certificateRule === 'on_completion' || m.settings.certificateRule === 'on_pass').length;
  if (course.certificates.module.enabled && certificates > 0) {
    lines.push(`${certificates} module${certificates === 1 ? '' : 's'} give${certificates === 1 ? 's' : ''} a certificate.`);
  }

  lines.push('Feedback is always optional and never changes progress, scores or certificates.');

  if (course.finalAssessment?.questions.length) {
    const when =
      p.finalAvailability === 'always'
        ? 'at any time'
        : p.finalAvailability === 'after_all_modules'
          ? 'after every module is finished'
          : 'after the required modules are finished';
    lines.push(`The final exam opens ${when}${course.certificates.final.enabled ? ' and decides the course certificate' : ''}.`);
  }

  const done: string[] = [];
  if (p.completion.requireAllRequiredModules) done.push('every required module is finished');
  if (p.completion.requireFinalAssessmentPass && course.finalAssessment) done.push('the final exam is passed');
  lines.push(done.length ? `The course is complete when ${done.join(' and ')}.` : 'The course is complete once the learner has opened every module.');

  return lines;
}
