/**
 * MOCK DATA - seeded courses for the Course Management prototype.
 * Used only until a course API is connected (see courseStore.ts).
 */
import type { Assessment, AssessmentKind, Audience, Chapter, Course, CourseModule, CourseStatus, ModuleCertRule, Question } from '../../types/course';
import { createAssessment, createEmptyCourse, defaultAccess, newId } from '../course/factories';
import { createFeedbackForm } from '../course/feedback';

type QuestionSeed = [text: string, options: string[], correct: number[]];

function q([text, options, correct]: QuestionSeed): Question {
  const isTrueFalse = options.length === 2 && options[0] === 'True';
  return {
    id: newId('q'),
    type: isTrueFalse ? 'true_false' : correct.length > 1 ? 'multiple' : 'single',
    text,
    options: options.map((option, index) => ({ id: newId('opt'), text: option, correct: correct.includes(index) })),
    marks: correct.length > 1 ? 2 : 1,
    explanation: '',
  };
}

function quiz(kind: AssessmentKind, title: string, seeds: QuestionSeed[], passingPercent?: number): Assessment {
  const base = createAssessment(kind, title);
  return { ...base, questions: seeds.map(q), passingPercent: passingPercent ?? base.passingPercent };
}

const p = (text: string) => `<p>${text}</p>`;
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

function chapter(
  title: string,
  pages: { title: string; html: string }[],
  options: { quizMustPass?: boolean; required?: boolean; assessment?: Assessment | null } = {},
): Chapter {
  return {
    id: newId('ch'),
    title,
    summary: '',
    pages: pages.map((page) => ({
      id: newId('page'),
      title: page.title,
      kind: 'content' as const,
      blocks: [{ id: newId('blk'), type: 'rich_text' as const, html: page.html }],
    })),
    assessment: options.assessment ?? null,
    feedback: null,
    settings: { required: options.required ?? true, estimatedMinutes: 20, quizMustPass: options.quizMustPass ?? false },
  };
}

function module(
  title: string,
  description: string,
  chapters: Chapter[],
  quizSeeds: QuestionSeed[] | null,
  rule: ModuleCertRule,
  feedback: CourseModule['feedback'] = null,
): CourseModule {
  return {
    id: newId('mod'),
    title,
    description,
    chapters,
    postAssessment: quizSeeds ? quiz('module_post', `${title} quiz`, quizSeeds) : null,
    feedback,
    settings: { required: true, adminUnlocked: false, certificateRule: rule },
  };
}

/* --- Flagship course: every feature in use ----------------------------------- */

function flagshipCourse(): Course {
  const base = createEmptyCourse();
  const audiences: Audience[] = ['special_educator', 'teacher'];

  const policy = chapter(
    'Legal and policy framework',
    [{ title: 'Key policies', html: p('The <strong>Rights of Persons with Disabilities Act, 2016</strong> requires inclusive education in government-funded schools.') }],
    {
      quizMustPass: true,
      assessment: quiz('chapter', 'Policy check', [
        ['Which act defines 21 categories of disability in India?', ['RTE Act 2009', 'RPwD Act 2016', 'NEP 2020', 'PWD Act 1995'], [1]],
        ['NEP 2020 recommends inclusive education for all children.', ['Yes', 'No'], [0]],
      ]),
    },
  );
  if (policy.assessment) {
    policy.assessment.questions[1] = { ...policy.assessment.questions[1]!, type: 'yes_no' };
  }

  const inclusion = chapter('What is inclusive education?', [
    { title: 'Defining inclusion', html: '<h2>Inclusion is a process, not a place</h2>' + p('Every child learns <strong>together</strong>, with the support they need.') },
    { title: 'Inclusion in practice', html: p('Look at the environment first: what stops this child from taking part?') },
  ]);

  const module1 = module(
    'Understanding Inclusion',
    'What inclusive education means and why it matters for every child.',
    [inclusion, policy],
    [
      ['Inclusive education places the barrier in…', ['The child', 'The environment', 'The parent', 'The curriculum only'], [1]],
      ['Which of these are principles of inclusion?', ['Every child belongs', 'Separate classrooms', 'Support travels with the learner', 'Uniform pace for all'], [0, 2]],
      ['Inclusion is a place, not a process.', ['True', 'False'], [1]],
      ['The RPwD Act was passed in…', ['2009', '2012', '2016', '2020'], [2]],
    ],
    'on_pass',
    { ...createFeedbackForm('How was Module 1?'), intro: 'Tell us what helped. You can skip this.' },
  );

  const observation = chapter('Observation in the classroom', [
    { title: 'Signs to notice', html: '<h2>Look for patterns, not single events</h2>' + p('Note how often a behaviour happens, and what helps.') },
  ]);
  const screening = chapter('Using screening tools', [{ title: 'The screening checklist', html: p('Screening is not diagnosis. It flags children who may need a closer look.') }], {
    required: false,
  });
  const module2 = module(
    'Early Identification',
    'Spotting learning needs early using observation and screening.',
    [observation, screening],
    [
      ['Screening is the same as diagnosis.', ['True', 'False'], [1]],
      ['Good observation records…', ['Only one-off incidents', 'Patterns over time', 'The child’s marks only', 'Parent opinions only'], [1]],
    ],
    'on_completion',
  );

  const udl = chapter('Universal Design for Learning', [
    { title: 'The three principles of UDL', html: '<ol><li>Multiple means of engagement</li><li>Multiple means of representation</li><li>Multiple means of action and expression</li></ol>' },
  ]);
  const module3 = module('Classroom Strategies', 'Practical, low-cost strategies that help every learner.', [udl], null, 'unset');

  return {
    ...base,
    name: 'Foundations of Inclusive Education',
    description: 'A practical introduction to inclusive classrooms: policy, early identification and everyday teaching strategies.',
    category: 'inclusive-education',
    durationMinutes: 390,
    objectives: ['Explain the rights-based approach to inclusion', 'Identify early signs of learning needs', 'Apply UDL strategies in a regular classroom'],
    prerequisites: ['Basic classroom teaching experience'],
    audiences,
    status: 'published',
    createdAt: daysAgo(40),
    updatedAt: daysAgo(2),
    introduction: {
      title: 'Welcome to Foundations of Inclusive Education',
      bodyHtml: p('This course will help you build a classroom where <strong>every child belongs</strong>. Work through each module at your own pace.'),
      overview: 'Three modules covering the why, the who and the how of inclusive education.',
      objectives: ['Understand inclusion as a right', 'Recognise early signs of need', 'Use practical classroom strategies'],
      outcomes: ['Plan an inclusive lesson', 'Run a basic screening', 'Earn a PI certificate'],
      durationLabel: 'About 6.5 hours',
      resources: ['Notebook for reflections'],
      media: { kind: 'none', url: '', fileName: '' },
    },
    preAssessment: quiz('pre', 'Starting quiz', [['Have you taught a child with a disability before?', ['Yes', 'No'], [0]]], 0),
    modules: [module1, module2, module3],
    finalAssessment: quiz(
      'final',
      'Final exam',
      [
        ['Which act recognises 21 disabilities?', ['RTE Act', 'RPwD Act 2016', 'NEP 2020', 'None'], [1]],
        ['Screening replaces formal diagnosis.', ['True', 'False'], [1]],
        ['UDL principles include…', ['Multiple means of engagement', 'One fixed teaching method', 'Multiple means of representation', 'Strict uniform tests'], [0, 2]],
        ['The best record of a learning need is…', ['A single incident', 'A pattern over time', 'A rumour', 'A test score alone'], [1]],
        ['Inclusion is a process, not a place.', ['True', 'False'], [0]],
      ],
      60,
    ),
    feedback: { ...createFeedbackForm('About this course'), intro: 'Your feedback helps us improve the course. You can skip it.' },
    progression: { ...base.progression, moduleUnlock: 'sequential', preAssessment: 'optional' },
    access: {
      ...defaultAccess(audiences),
      startDate: '2026-11-01',
      endDate: '2027-10-31',
      enrollmentStart: '2026-11-01',
      enrollmentEnd: '2027-09-30',
      audienceAccess: [
        { audience: 'special_educator', enrollment: 'open', mandatory: true, certificateEligible: true },
        { audience: 'teacher', enrollment: 'open', mandatory: false, certificateEligible: true },
      ],
    },
    version: 2,
    publishedAt: daysAgo(5),
    liveSnapshot: null,
    history: [],
  };
}

/* --- Lighter catalogue courses ------------------------------------------------ */

interface LightSeed {
  name: string;
  description: string;
  category: string;
  minutes: number;
  audiences: Audience[];
  status: CourseStatus;
  modules: string[];
  chaptersPerModule: number;
  updated: number;
  rule: ModuleCertRule;
}

function lightCourse(seed: LightSeed): Course {
  const base = createEmptyCourse();
  const modules = seed.modules.map((title, index) => {
    const built = module(
      title,
      '',
      Array.from({ length: seed.chaptersPerModule }, (_, chapterIndex) =>
        chapter(`${title}: part ${chapterIndex + 1}`, [{ title: 'Overview', html: p(`Learning content for ${title}.`) }]),
      ),
      null,
      seed.rule,
    );
    return { ...built, settings: { required: true, adminUnlocked: index === 0, certificateRule: seed.rule } };
  });
  return {
    ...base,
    name: seed.name,
    description: seed.description,
    category: seed.category,
    durationMinutes: seed.minutes,
    audiences: seed.audiences,
    status: seed.status,
    createdAt: daysAgo(seed.updated + 20),
    updatedAt: daysAgo(seed.updated),
    introduction: { ...base.introduction, title: `Welcome to ${seed.name}`, overview: seed.description, bodyHtml: p(seed.description) },
    modules,
    finalAssessment: quiz('final', 'Final exam', [['I have completed every module of this course.', ['True', 'False'], [0]]]),
    access: defaultAccess(seed.audiences),
    version: seed.status === 'published' ? 1 : 0,
    publishedAt: seed.status === 'published' ? daysAgo(seed.updated) : null,
    liveSnapshot: null,
  };
}

export function seedCourses(): Course[] {
  return [
    flagshipCourse(),
    lightCourse({
      name: 'Supporting Children with Autism',
      description: 'Communication, routines and sensory-friendly classrooms for autistic learners.',
      category: 'classroom-strategies',
      minutes: 300,
      audiences: ['special_educator', 'teacher', 'parent'],
      status: 'published',
      modules: ['Understanding autism', 'Communication supports', 'Sensory needs', 'Positive routines'],
      chaptersPerModule: 3,
      updated: 5,
      rule: 'none',
    }),
    lightCourse({
      name: 'Parents as Partners',
      description: 'Simple activities parents can do at home to support learning.',
      category: 'parent-engagement',
      minutes: 120,
      audiences: ['parent'],
      status: 'published',
      modules: ['Learning at home', 'Working with the school'],
      chaptersPerModule: 2,
      updated: 12,
      rule: 'on_completion',
    }),
    lightCourse({
      name: 'Assistive Technology Basics',
      description: 'Low- and high-tech tools that remove barriers to learning.',
      category: 'assistive-technology',
      minutes: 180,
      audiences: ['special_educator', 'teacher'],
      status: 'draft',
      modules: ['What is AT?', 'Choosing the right tool', 'AT in the classroom'],
      chaptersPerModule: 2,
      updated: 1,
      rule: 'unset',
    }),
    lightCourse({
      name: 'Reading Difficulties and Dyslexia',
      description: 'Recognising reading difficulties and structured literacy approaches.',
      category: 'early-identification',
      minutes: 240,
      audiences: ['teacher', 'special_educator'],
      status: 'draft',
      modules: ['How reading develops', 'Signs of dyslexia', 'Structured literacy'],
      chaptersPerModule: 2,
      updated: 3,
      rule: 'unset',
    }),
    lightCourse({
      name: 'Behaviour as Communication',
      description: 'Understanding the needs behind behaviour and responding positively.',
      category: 'classroom-strategies',
      minutes: 150,
      audiences: ['teacher', 'parent'],
      status: 'published',
      modules: ['Why behaviour happens', 'Positive responses'],
      chaptersPerModule: 2,
      updated: 20,
      rule: 'none',
    }),
    lightCourse({
      name: 'PI Orientation 2025',
      description: 'Orientation for the 2025 Project Inclusion cohort.',
      category: 'professional-development',
      minutes: 90,
      audiences: ['special_educator'],
      status: 'archived',
      modules: ['Programme overview', 'Tools and reporting'],
      chaptersPerModule: 1,
      updated: 160,
      rule: 'none',
    }),
  ];
}
