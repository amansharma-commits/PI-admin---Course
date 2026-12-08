import type { Course, CourseModule, ProgressionRule, RuleCondition } from '../../types/course';

/**
 * BRD 6.7 / 6.8 unlock and certificate rules, derived from the settings.
 *
 * Module unlocking (BRD 6.7, BR-012..014):
 *  - sequential: the next module opens when the previous one is complete and,
 *    if it has a module quiz, that quiz is passed at its pass mark.
 *  - free / manual: no automatic unlock (manual opens are an admin setting).
 *
 * Module pass (BR-012, BR-013): with a quiz, complete + pass mark; without a
 * quiz, completing all required chapters is enough.
 *
 * Module certificate (BR-015): issued only when the admin chose a rule. A quiz
 * is never required for a certificate unless the rule says so.
 *
 * Ids are derived from the module ids, never random, so deriving the rules
 * again on the same settings gives the same result. That keeps "unsaved
 * changes" comparisons between the working copy and the live version honest.
 */

const key = (...parts: string[]) => parts.join('__');

function completed(module: CourseModule): RuleCondition {
  return { id: key(module.id, 'completed'), type: 'module_completed', moduleId: module.id };
}

function passed(module: CourseModule): RuleCondition[] {
  if (!module.postAssessment) return [];
  return [
    {
      id: key(module.id, 'quiz-passed'),
      type: 'assessment_score',
      assessmentId: module.postAssessment.id,
      operator: '>=',
      value: module.postAssessment.passingPercent,
    },
  ];
}

export function deriveRules(course: Course): ProgressionRule[] {
  const rules: ProgressionRule[] = [];
  const sequential = course.progression.moduleUnlock === 'sequential';

  course.modules.forEach((module, index) => {
    const previous = course.modules[index - 1];
    if (sequential && previous) {
      rules.push({
        id: key(module.id, 'unlock'),
        name: `Open ${module.title}`,
        enabled: true,
        conditions: [completed(previous), ...passed(previous)],
        actions: [{ id: key(module.id, 'unlock-action'), type: 'unlock_module', moduleId: module.id }],
      });
    }

    rules.push({
      id: key(module.id, 'pass'),
      name: `${module.title} passed`,
      enabled: true,
      conditions: [completed(module), ...passed(module)],
      actions: [{ id: key(module.id, 'pass-action'), type: 'mark_module_passed', moduleId: module.id }],
    });

    const certRule = module.settings.certificateRule;
    const issues =
      course.certificates.module.enabled &&
      (certRule === 'on_completion' || (certRule === 'on_pass' && module.postAssessment !== null));
    if (issues) {
      rules.push({
        id: key(module.id, 'certificate'),
        name: `${module.title} certificate`,
        enabled: true,
        conditions: certRule === 'on_pass' ? [completed(module), ...passed(module)] : [completed(module)],
        actions: [{ id: key(module.id, 'certificate-action'), type: 'issue_module_certificate', moduleId: module.id }],
      });
    }
  });

  return rules;
}

/** Returns the course with its derived rules refreshed. Cheap enough to run on every edit. */
export function withRules(course: Course): Course {
  return { ...course, progression: { ...course.progression, rules: deriveRules(course) } };
}
