import type {
  AccessSettings,
  Assessment,
  AssessmentKind,
  Audience,
  CertificateBand,
  CertificateSettings,
  CertificateTemplate,
  Chapter,
  ContentBlock,
  ContentBlockType,
  ContentPage,
  Course,
  CourseModule,
  PageKind,
  ProgressionSettings,
  Question,
  QuestionType,
} from '../../types/course';
import { ASSESSMENT_KIND_LABEL, WRITTEN_TYPES } from '../../types/course';

let counter = 0;

/** Short collision-resistant id; stable enough for client-side drafts. */
export function newId(prefix: string): string {
  counter = (counter + 1) % 1_000_000;
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${random}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

/* --- Questions ------------------------------------------------------------ */

const fixedOptions = (type: QuestionType) =>
  type === 'yes_no'
    ? [
        { id: newId('opt'), text: 'Yes', correct: true },
        { id: newId('opt'), text: 'No', correct: false },
      ]
    : [
        { id: newId('opt'), text: 'True', correct: true },
        { id: newId('opt'), text: 'False', correct: false },
      ];

export function createQuestion(type: QuestionType = 'single'): Question {
  if (type === 'true_false' || type === 'yes_no') {
    return { id: newId('q'), type, text: '', options: fixedOptions(type), marks: 1, explanation: '' };
  }
  if (WRITTEN_TYPES.includes(type)) {
    return { id: newId('q'), type, text: '', options: [], marks: 1, explanation: '' };
  }
  const options = [
    { id: newId('opt'), text: '', correct: true },
    { id: newId('opt'), text: '', correct: false },
    { id: newId('opt'), text: '', correct: false },
  ];
  return { id: newId('q'), type, text: '', options, marks: 1, explanation: '' };
}

/** Converts a question to another type, keeping as much as is meaningful. */
export function convertQuestionType(question: Question, type: QuestionType): Question {
  if (question.type === type) return question;
  if (type === 'true_false' || type === 'yes_no') return { ...question, type, options: fixedOptions(type) };
  if (WRITTEN_TYPES.includes(type)) return { ...question, type, options: [] };
  let options = question.options.length && question.type !== 'true_false' && question.type !== 'yes_no' ? question.options : createQuestion(type).options;
  if (type === 'single') {
    const firstCorrect = options.findIndex((option) => option.correct);
    options = options.map((option, index) => ({ ...option, correct: index === (firstCorrect === -1 ? 0 : firstCorrect) }));
  }
  return { ...question, type, options };
}

/* --- Assessments ------------------------------------------------------------ */

export function createAssessment(kind: AssessmentKind, title?: string): Assessment {
  const isFinal = kind === 'final';
  return {
    id: newId('asmt'),
    kind,
    title: title ?? ASSESSMENT_KIND_LABEL[kind],
    instructions:
      kind === 'pre'
        ? 'This short quiz helps us understand what you already know. There is no penalty for wrong answers.'
        : 'Read each question carefully and choose the best answer.',
    questions: [],
    passingPercent: kind === 'pre' ? 0 : 60,
    timeLimitMinutes: isFinal ? 30 : 0,
    randomizeQuestions: isFinal,
    randomizeOptions: false,
    showCorrectAnswers: isFinal ? 'after_last_attempt' : 'after_submit',
    feedback: {
      passMessage: 'Well done! You have passed this quiz.',
      failMessage: 'You did not reach the passing score yet. Review the material and try again.',
      showQuestionFeedback: !isFinal,
    },
    maxAttempts: isFinal ? 3 : null,
    retake: 'after_fail',
    retryDelayHours: 0,
  };
}

/* --- Content ------------------------------------------------------------------ */

export function createBlock(type: ContentBlockType): ContentBlock {
  switch (type) {
    case 'rich_text':
      return { id: newId('blk'), type, html: '<p></p>' };
    case 'image':
      return { id: newId('blk'), type, url: '', alt: '', caption: '' };
    case 'video':
      return { id: newId('blk'), type, source: 'embed', url: '', fileName: '', caption: '' };
    case 'file':
      return { id: newId('blk'), type, fileKind: 'pdf', title: '', fileName: '', sizeLabel: '', url: '', downloadable: true };
  }
}

export function createPage(kind: PageKind, title?: string): ContentPage {
  return {
    id: newId('page'),
    title: title ?? (kind === 'video' ? 'New video page' : 'New content page'),
    kind,
    blocks: [createBlock(kind === 'video' ? 'video' : 'rich_text')],
  };
}

export function createChapter(position: number): Chapter {
  return {
    id: newId('ch'),
    title: `Chapter ${position}`,
    summary: '',
    pages: [createPage('content', 'Introduction')],
    assessment: null,
    feedback: null,
    settings: { required: true, estimatedMinutes: 20, quizMustPass: false },
  };
}

/** A new module has no quiz and an explicit, not-yet-chosen certificate rule (BR-015). */
export function createModule(position: number): CourseModule {
  return {
    id: newId('mod'),
    title: `Module ${position}`,
    description: '',
    chapters: [createChapter(1)],
    postAssessment: null,
    feedback: null,
    settings: { required: true, adminUnlocked: false, certificateRule: 'unset' },
  };
}

/* --- Deep copies with fresh ids ---------------------------------------------------- */

function cloneAssessment(assessment: Assessment | null): Assessment | null {
  if (!assessment) return null;
  return { ...structuredClone(assessment), id: newId('asmt'), questions: assessment.questions.map(cloneQuestion) };
}

export function cloneQuestion(question: Question): Question {
  return {
    ...structuredClone(question),
    id: newId('q'),
    options: question.options.map((option) => ({ ...option, id: newId('opt') })),
  };
}

export function clonePage(page: ContentPage): ContentPage {
  return {
    ...structuredClone(page),
    id: newId('page'),
    blocks: page.blocks.map((block) => ({ ...structuredClone(block), id: newId('blk') })),
  };
}

export function cloneChapter(chapter: Chapter, suffix = ' (copy)'): Chapter {
  return {
    ...structuredClone(chapter),
    id: newId('ch'),
    title: `${chapter.title}${suffix}`,
    pages: chapter.pages.map(clonePage),
    assessment: cloneAssessment(chapter.assessment),
  };
}

export function cloneModule(module: CourseModule, suffix = ' (copy)'): CourseModule {
  return {
    ...structuredClone(module),
    id: newId('mod'),
    title: `${module.title}${suffix}`,
    chapters: module.chapters.map((chapter) => cloneChapter(chapter, '')),
    postAssessment: cloneAssessment(module.postAssessment),
  };
}

/** Duplicates a whole course as a new draft. Rules are derived again afterwards. */
export function cloneCourse(course: Course): Course {
  const timestamp = nowIso();
  return {
    ...structuredClone(course),
    id: newId('course'),
    name: `${course.name} (copy)`,
    status: 'draft',
    createdAt: timestamp,
    updatedAt: timestamp,
    modules: course.modules.map((module) => cloneModule(module, '')),
    feedback: course.feedback,
    preAssessment: cloneAssessment(course.preAssessment),
    finalAssessment: cloneAssessment(course.finalAssessment),
    progression: { ...structuredClone(course.progression), rules: [] },
    certificates: {
      ...structuredClone(course.certificates),
      final: {
        ...structuredClone(course.certificates.final),
        bands: course.certificates.final.bands.map((band) => ({ ...structuredClone(band), id: newId('band') })),
      },
    },
    version: 0,
    publishedAt: null,
    liveSnapshot: null,
    history: [],
  };
}

/* --- Defaults ----------------------------------------------------------------------- */

export function defaultTemplate(style: CertificateTemplate['style'] = 'classic', accent = '#1010f5'): CertificateTemplate {
  return { style, accent, backgroundUrl: '', backgroundName: '' };
}

/** BRD 6.8: below 60% fail; 60–75% inclusive XYZ; above 75% Excellence. */
export function defaultBands(): CertificateBand[] {
  return [
    {
      id: newId('band'),
      name: 'Not passed',
      minScore: 0,
      maxScore: 59,
      outcome: 'fail',
      description: 'Below the pass mark. The learner can try again.',
      template: defaultTemplate('classic', '#8a92a3'),
      allowUpgrade: false,
    },
    {
      id: newId('band'),
      name: 'XYZ Certificate',
      minScore: 60,
      maxScore: 75,
      outcome: 'certificate',
      description: 'Awarded for passing the final exam.',
      template: defaultTemplate('classic', '#1010f5'),
      allowUpgrade: true,
    },
    {
      id: newId('band'),
      name: 'Excellence Certificate',
      minScore: 76,
      maxScore: 100,
      outcome: 'certificate',
      description: 'Awarded for outstanding performance in the final exam.',
      template: defaultTemplate('modern', '#b45309'),
      allowUpgrade: false,
    },
  ];
}

export function defaultCertificates(): CertificateSettings {
  return {
    module: {
      enabled: true,
      template: defaultTemplate('minimal', '#1010f5'),
      title: 'Module Completion Certificate',
      description: 'has successfully completed the module',
      showLearnerName: true,
      showModuleName: true,
      showCompletionDate: true,
      showCertificateId: true,
      idPrefix: 'PI-MOD',
    },
    final: {
      enabled: true,
      bands: defaultBands(),
      upgradeAttempts: 1,
      upgradeWindowDays: null,
      maxFailRetakes: null,
      idPrefix: 'PI-CRS',
    },
  };
}

export function defaultProgression(): ProgressionSettings {
  return {
    preAssessment: 'disabled',
    preAssessmentMustPass: false,
    finalAvailability: 'after_required_modules',
    completion: { requireAllRequiredModules: true, requireFinalAssessmentPass: true },
    moduleUnlock: 'sequential',
    moduleCompletion: 'required_chapters',
    chapterNavigation: 'sequential',
    rules: [],
  };
}

export function defaultAccess(audiences: Audience[]): AccessSettings {
  return {
    startDate: '',
    endDate: '',
    enrollmentOpen: true,
    enrollmentStart: '',
    enrollmentEnd: '',
    active: true,
    enrollmentMode: 'open',
    roleBased: true,
    visibility: 'audience_only',
    audienceAccess: audiences.map((audience) => ({ audience, enrollment: 'open', mandatory: false, certificateEligible: true })),
  };
}

export function createEmptyCourse(): Course {
  const timestamp = nowIso();
  return {
    id: newId('course'),
    name: '',
    description: '',
    thumbnail: '',
    category: '',
    durationMinutes: 0,
    objectives: [],
    prerequisites: [],
    prerequisiteCourseIds: [],
    audiences: [],
    status: 'draft',
    createdAt: timestamp,
    updatedAt: timestamp,
    introduction: {
      title: 'Welcome to the course',
      bodyHtml: '',
      overview: '',
      objectives: [],
      outcomes: [],
      durationLabel: '',
      resources: [],
      media: { kind: 'none', url: '', fileName: '' },
    },
    preAssessment: null,
    modules: [],
    finalAssessment: createAssessment('final'),
    feedback: null,
    progression: defaultProgression(),
    certificates: defaultCertificates(),
    access: defaultAccess([]),
    version: 0,
    publishedAt: null,
    liveSnapshot: null,
    history: [],
  };
}
