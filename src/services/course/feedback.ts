import type { Chapter, Course, CourseModule, FeedbackForm, FeedbackOwner, FeedbackQuestion, FeedbackQuestionType } from '../../types/course';
import { newId } from './factories';

/* BRD 6.6: feedback is optional at chapter, module and course level. It never
   blocks progression, completion or certification, and never changes scores. */

export const FEEDBACK_POLICY = 'Feedback is always optional. Learners can skip it. It never changes quiz scores, progress, unlocking or certificates.';

export function createFeedbackQuestion(type: FeedbackQuestionType = 'rating'): FeedbackQuestion {
  return {
    id: newId('fq'),
    type,
    text: '',
    options: type === 'single' ? ['', ''] : [],
  };
}

export function createFeedbackForm(title = 'Your feedback'): FeedbackForm {
  return {
    enabled: true,
    title,
    intro: 'Your answers help us improve this part of the course. You can skip this.',
    questions: [{ ...createFeedbackQuestion('rating'), text: 'How useful was this?' }],
  };
}

export function feedbackFor(course: Course, owner: FeedbackOwner): FeedbackForm | null {
  if (owner.kind === 'course') return course.feedback;
  if (owner.kind === 'module') return course.modules.find((m) => m.id === owner.moduleId)?.feedback ?? null;
  return findChapter(course, owner.chapterId)?.feedback ?? null;
}

export function withFeedback(course: Course, owner: FeedbackOwner, form: FeedbackForm | null): Course {
  if (owner.kind === 'course') return { ...course, feedback: form };
  if (owner.kind === 'module') {
    return { ...course, modules: course.modules.map((m) => (m.id === owner.moduleId ? { ...m, feedback: form } : m)) };
  }
  return {
    ...course,
    modules: course.modules.map((m) => ({
      ...m,
      chapters: m.chapters.map((c) => (c.id === owner.chapterId ? { ...c, feedback: form } : c)),
    })),
  };
}

export function findChapter(course: Course, chapterId: string): Chapter | undefined {
  for (const module of course.modules) {
    const chapter = module.chapters.find((c) => c.id === chapterId);
    if (chapter) return chapter;
  }
  return undefined;
}

export function findModule(course: Course, moduleId: string): CourseModule | undefined {
  return course.modules.find((m) => m.id === moduleId);
}

/** Every feedback form in the course, with where it lives (for the Feedback settings page). */
export function allFeedback(course: Course): { owner: FeedbackOwner; label: string; form: FeedbackForm }[] {
  const list: { owner: FeedbackOwner; label: string; form: FeedbackForm }[] = [];
  if (course.feedback) list.push({ owner: { kind: 'course' }, label: 'Whole course', form: course.feedback });
  course.modules.forEach((module, mi) => {
    if (module.feedback) list.push({ owner: { kind: 'module', moduleId: module.id }, label: `Module ${mi + 1}: ${module.title}`, form: module.feedback });
    module.chapters.forEach((chapter) => {
      if (chapter.feedback) {
        list.push({ owner: { kind: 'chapter', chapterId: chapter.id }, label: `${module.title} › ${chapter.title}`, form: chapter.feedback });
      }
    });
  });
  return list;
}

export function ownerKey(owner: FeedbackOwner): string {
  if (owner.kind === 'course') return 'course';
  return owner.kind === 'module' ? `module:${owner.moduleId}` : `chapter:${owner.chapterId}`;
}
