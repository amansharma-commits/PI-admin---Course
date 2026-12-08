import type { Assessment, Chapter, Course, CourseModule } from '../../types/course';
import { allAssessments } from './progressionEngine';

/** Immutable update helpers for nested course structures. */

export function updateModule(course: Course, moduleId: string, recipe: (module: CourseModule) => CourseModule): Course {
  return { ...course, modules: course.modules.map((m) => (m.id === moduleId ? recipe(m) : m)) };
}

export function updateChapter(
  course: Course,
  moduleId: string,
  chapterId: string,
  recipe: (chapter: Chapter) => Chapter,
): Course {
  return updateModule(course, moduleId, (module) => ({
    ...module,
    chapters: module.chapters.map((c) => (c.id === chapterId ? recipe(c) : c)),
  }));
}

export interface ChapterLocation {
  module: CourseModule;
  moduleIndex: number;
  chapter: Chapter;
  chapterIndex: number;
}

export function locateChapter(course: Course, chapterId: string): ChapterLocation | null {
  for (let moduleIndex = 0; moduleIndex < course.modules.length; moduleIndex += 1) {
    const module = course.modules[moduleIndex];
    if (!module) continue;
    const chapterIndex = module.chapters.findIndex((c) => c.id === chapterId);
    const chapter = module.chapters[chapterIndex];
    if (chapter) return { module, moduleIndex, chapter, chapterIndex };
  }
  return null;
}

/** Replaces an assessment wherever it lives in the course. */
export function replaceAssessment(course: Course, assessment: Assessment): Course {
  if (course.preAssessment?.id === assessment.id) return { ...course, preAssessment: assessment };
  if (course.finalAssessment?.id === assessment.id) return { ...course, finalAssessment: assessment };
  return {
    ...course,
    modules: course.modules.map((module) => ({
      ...module,
      postAssessment: module.postAssessment?.id === assessment.id ? assessment : module.postAssessment,
      chapters: module.chapters.map((chapter) =>
        chapter.assessment?.id === assessment.id ? { ...chapter, assessment } : chapter,
      ),
    })),
  };
}

/**
 * Updates an assessment and keeps score conditions that were generated from
 * its old pass mark in step with the new one.
 */
export function syncPassMark(course: Course, next: Assessment): Course {
  const previous = allAssessments(course).find((a) => a.id === next.id);
  const updated = replaceAssessment(course, next);
  if (!previous || previous.passingPercent === next.passingPercent) return updated;
  return {
    ...updated,
    progression: {
      ...updated.progression,
      rules: updated.progression.rules.map((rule) => ({
        ...rule,
        conditions: rule.conditions.map((c) =>
          c.type === 'assessment_score' && c.assessmentId === next.id && c.value === previous.passingPercent ? { ...c, value: next.passingPercent } : c,
        ),
      })),
    },
  };
}

/** Applies the same change to every module and chapter quiz (not the starting quiz or final exam). */
export function updateAllQuizzes(course: Course, recipe: (assessment: Assessment) => Assessment): Course {
  return allAssessments(course)
    .filter((a) => a.kind === 'module_post' || a.kind === 'chapter')
    .reduce((current, assessment) => syncPassMark(current, recipe(assessment)), course);
}

/** Removes rules that reference a deleted module / assessment. */
export function pruneRules(course: Course): Course {
  const moduleIds = new Set(course.modules.map((m) => m.id));
  const assessmentIds = new Set<string>();
  if (course.preAssessment) assessmentIds.add(course.preAssessment.id);
  if (course.finalAssessment) assessmentIds.add(course.finalAssessment.id);
  course.modules.forEach((m) => {
    if (m.postAssessment) assessmentIds.add(m.postAssessment.id);
    m.chapters.forEach((c) => c.assessment && assessmentIds.add(c.assessment.id));
  });
  const rules = course.progression.rules
    .map((rule) => ({
      ...rule,
      conditions: rule.conditions.filter((c) =>
        c.type === 'module_completed' ? moduleIds.has(c.moduleId) : assessmentIds.has(c.assessmentId),
      ),
      actions: rule.actions.filter((a) => moduleIds.has(a.moduleId)),
    }))
    .filter((rule) => rule.conditions.length > 0 || rule.actions.length > 0);
  return { ...course, progression: { ...course.progression, rules } };
}
