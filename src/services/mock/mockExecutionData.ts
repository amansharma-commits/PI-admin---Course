/**
 * DEVELOPMENT FIXTURE - NOT PRODUCTION DATA.
 *
 * Deterministic generator for the Teacher-wise Plan Execution report.
 * 240 teachers spread across the mock location tree; the first five rows match
 * the reference design. Seeded so every load (and filter combination) is stable.
 *
 * Replace by configuring VITE_API_BASE_URL + VITE_EXEC_REPORT_ENDPOINT.
 */
import type {
  AchievedLevel,
  ExecutionStatus,
  StudentDomain,
  StudentObservation,
  StudentPlanDetail,
  StudentSubDomain,
  TeacherPlanExecution,
  UserType,
} from '../../types/executionReport';
import { MOCK_DOMAINS, MOCK_LOCATIONS } from './mockLocationData';

const TOTAL_TEACHERS = 240;

/** Mock approximation of unique students (backend computes this exactly). */
export const UNIQUE_STUDENT_RATIO = 0.3;

interface SchoolRef {
  stateId: string;
  stateName: string;
  districtId: string;
  districtName: string;
  blockId: string;
  blockName: string;
  schoolId: string;
  schoolName: string;
}

export const ALL_SCHOOLS: SchoolRef[] = MOCK_LOCATIONS.flatMap((state) =>
  state.districts.flatMap((district) =>
    district.blocks.flatMap((block) =>
      block.schools.map((school) => ({
        stateId: state.id,
        stateName: state.name,
        districtId: district.id,
        districtName: district.name,
        blockId: block.id,
        blockName: block.name,
        schoolId: school.id,
        schoolName: school.name,
      })),
    ),
  ),
);

const TONK = ALL_SCHOOLS.filter((school) => school.districtId === 'di-tonk');

const FIRST_NAMES = [
  'Ramesh', 'Sunita', 'Amit', 'Neha', 'Pooja', 'Rahul', 'Priya', 'Vikas', 'Anita',
  'Suresh', 'Kavita', 'Deepak', 'Manoj', 'Sarita', 'Ravi', 'Anjali', 'Pankaj',
  'Rekha', 'Sanjay', 'Meena', 'Arun', 'Divya', 'Rajesh', 'Kiran', 'Mohan',
];
const LAST_NAMES = [
  'Kumar', 'Sharma', 'Singh', 'Verma', 'Mehta', 'Patel', 'Yadav', 'Gupta',
  'Joshi', 'Nair', 'Chauhan', 'Rathore', 'Tiwari', 'Mishra', 'Panwar',
];
const INPUT_LEVELS = ['L1', 'L2', 'L3'] as const;

/** Mulberry32 - tiny deterministic PRNG. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pad(value: number, size: number): string {
  return String(value).padStart(size, '0');
}

function isoDaysAgo(days: number, rnd: () => number): string {
  const date = new Date();
  date.setDate(date.getDate() - days - Math.floor(rnd() * 3));
  return date.toISOString().slice(0, 10);
}

type ReferenceRow = Omit<
  TeacherPlanExecution,
  'stateId' | 'stateName' | 'districtId' | 'districtName' | 'blockId' | 'blockName' | 'schoolId' | 'schoolName'
> & { school: number };

/** The five rows shown in the reference screenshot. */
const REFERENCE_ROWS: ReferenceRow[] = [
  {
    piId: 'PI001', teacherName: 'Ramesh Kumar', userType: 'teacher', mobileNumber: '9876543210',
    emailId: 'ramesh@abc.com', inputLevelId: 'L1', certificateHolder: true,
    studentsCovered: 10, plansAssigned: 10, plansExecuted: 10,
    plansByType: { 'Plan A': 3, 'Plan B': 3, 'Plan C': 2, 'Plan D': 2 },
    executionStatus: 'executed', lastExecutionDate: '2026-10-15', school: 0,
  },
  {
    piId: 'PI002', teacherName: 'Sunita Sharma', userType: 'special_educator', mobileNumber: '9876543211',
    emailId: 'sunita@abc.com', inputLevelId: 'L2', certificateHolder: false,
    studentsCovered: 9, plansAssigned: 10, plansExecuted: 8,
    plansByType: { 'Plan A': 3, 'Plan B': 3, 'Plan C': 2, 'Plan D': 2 },
    executionStatus: 'in_progress', lastExecutionDate: '2026-10-14', school: 0,
  },
  {
    piId: 'PI003', teacherName: 'Amit Singh', userType: 'teacher', mobileNumber: '9876543212',
    emailId: 'amit@abc.com', inputLevelId: 'L1', certificateHolder: true,
    studentsCovered: 8, plansAssigned: 8, plansExecuted: 8,
    plansByType: { 'Plan A': 3, 'Plan B': 2, 'Plan C': 2, 'Plan D': 1 },
    executionStatus: 'executed', lastExecutionDate: '2026-10-15', school: 1,
  },
  {
    piId: 'PI004', teacherName: 'Neha Verma', userType: 'professional', mobileNumber: '9876543213',
    emailId: 'neha@abc.com', inputLevelId: 'L3', certificateHolder: false,
    studentsCovered: 7, plansAssigned: 10, plansExecuted: 4,
    plansByType: { 'Plan A': 3, 'Plan B': 3, 'Plan C': 2, 'Plan D': 2 },
    executionStatus: 'in_progress', lastExecutionDate: '2026-10-13', school: 0,
  },
  {
    piId: 'PI005', teacherName: 'Pooja Mehta', userType: 'teacher', mobileNumber: '9876543214',
    emailId: 'pooja@abc.com', inputLevelId: 'L2', certificateHolder: true,
    studentsCovered: 6, plansAssigned: 8, plansExecuted: 0,
    plansByType: { 'Plan A': 2, 'Plan B': 2, 'Plan C': 2, 'Plan D': 2 },
    executionStatus: 'not_started', lastExecutionDate: null, school: 1,
  },
];

function buildTeachers(): TeacherPlanExecution[] {
  const rnd = mulberry32(20261015);
  const rows: TeacherPlanExecution[] = [];

  for (const ref of REFERENCE_ROWS) {
    const { school, ...clean } = ref;
    const place = TONK[school % TONK.length];
    rows.push({
      ...clean,
      stateId: place.stateId,
      stateName: place.stateName,
      districtId: place.districtId,
      districtName: place.districtName,
      blockId: place.blockId,
      blockName: place.blockName,
      schoolId: place.schoolId,
      schoolName: place.schoolName,
    });
  }

  const statuses: ExecutionStatus[] = ['executed', 'in_progress', 'not_started'];

  for (let i = rows.length; i < TOTAL_TEACHERS; i++) {
    const place = ALL_SCHOOLS[Math.floor(rnd() * ALL_SCHOOLS.length)];
    const name = `${FIRST_NAMES[Math.floor(rnd() * FIRST_NAMES.length)]} ${LAST_NAMES[Math.floor(rnd() * LAST_NAMES.length)]}`;
    const email = name.toLowerCase().replace(/[^a-z]+/g, '.');

    // ~77% executed / ~13% in progress / ~10% not started (as per reference).
    const roll = rnd();
    const executionStatus: ExecutionStatus =
      roll < 0.77 ? 'executed' : roll < 0.9 ? 'in_progress' : statuses[2];

    // 0..10 plans per teacher (never more than 10, as per reference).
    const plansAssigned = Math.floor(rnd() * 11);
    const plansExecuted =
      executionStatus === 'not_started' || plansAssigned === 0
        ? 0
        : executionStatus === 'executed'
          ? plansAssigned
          : plansAssigned > 1
            ? 1 + Math.floor(rnd() * (plansAssigned - 1))
            : 0;

    // Distribute the assigned plans across a random subset of plan types.
    const plansByType: Record<string, number> = {
      'Plan A': 0, 'Plan B': 0, 'Plan C': 0, 'Plan D': 0,
    };
    const typeNames = Object.keys(plansByType);
    let remaining = plansAssigned;
    while (remaining > 0) {
      const type = typeNames[Math.floor(rnd() * typeNames.length)];
      plansByType[type] += 1;
      remaining -= 1;
    }

    const userTypeRoll = rnd();
    const userType: UserType =
      userTypeRoll < 0.6 ? 'teacher' : userTypeRoll < 0.85 ? 'special_educator' : 'professional';

    rows.push({
      piId: `PI${pad(i + 1, 3)}`,
      teacherName: name,
      userType,
      mobileNumber: `987654${pad(3200 + i, 4)}`,
      emailId: `${email}@abc.com`,
      stateId: place.stateId,
      stateName: place.stateName,
      districtId: place.districtId,
      districtName: place.districtName,
      blockId: place.blockId,
      blockName: place.blockName,
      schoolId: place.schoolId,
      schoolName: place.schoolName,
      inputLevelId: INPUT_LEVELS[Math.floor(rnd() * INPUT_LEVELS.length)],
      certificateHolder: rnd() < 0.68,
      studentsCovered: Math.floor(rnd() * 11), // 0..10, never more than 10
      plansAssigned,
      plansExecuted,
      plansByType,
      executionStatus,
      lastExecutionDate:
        executionStatus === 'not_started' ? null : isoDaysAgo(Math.floor(rnd() * 45), rnd),
    });
  }

  // Make the teacher figures agree with their student records: the drawer
  // sums per-student observations, so the plan totals MUST be derived from
  // the same students, not rolled independently.
  return rows.map(deriveTeacherFigures);
}

/** Even round-robin distribution — always sums to the given total. */
function distributePlans(total: number): Record<string, number> {
  const types: Record<string, number> = {
    'Plan A': 0, 'Plan B': 0, 'Plan C': 0, 'Plan D': 0,
  };
  const keys = Object.keys(types);
  for (let i = 0; i < total; i++) types[keys[i % keys.length]] += 1;
  return types;
}

/**
 * Replaces a teacher's independently-rolled plan figures with the sums of the
 * same deterministic buildMockStudents() output the drawer shows: Plan Shared
 * = total student observations, Plans Executed = those executed; the overall
 * status and last-execution date follow from the same records.
 */
function deriveTeacherFigures(row: TeacherPlanExecution): TeacherPlanExecution {
  const students = buildMockStudents(row);
  const plansAssigned = students.reduce((sum, s) => sum + s.plansAssigned, 0);
  const plansExecuted = students.reduce((sum, s) => sum + s.plansExecuted, 0);
  const lastExecutionDate =
    students
      .map((s) => s.lastExecutionDate)
      .filter((date): date is string => date !== null)
      .sort()
      .at(-1) ?? null;
  return {
    ...row,
    plansAssigned,
    plansExecuted,
    plansByType: distributePlans(plansAssigned),
    executionStatus:
      plansAssigned === 0
        ? 'not_started'
        : plansExecuted === plansAssigned
          ? 'executed'
          : 'in_progress',
    lastExecutionDate,
  };
}

/**
 * Observation description templates. `{sub}` is replaced with the sub-domain
 * name. Includes deliberately long multi-sentence entries - the UI must render
 * them in full and never truncate.
 */
const OBSERVATION_TEMPLATES = [
  'Difficulty following two-step instructions during {sub} activities without repeated prompts.',
  'Recognises familiar words in {sub} tasks but hesitates with new vocabulary; benefits from picture support.',
  'Struggles to maintain balance and coordination during {sub} exercises; tires quickly and needs short breaks between attempts. Observed across three consecutive sessions with consistent difficulty in weight-shifting and bilateral movements, and the teacher noted reduced participation towards the end of each activity block.',
  'Shows limited eye contact and turn-taking during {sub} group work; responds better in one-to-one settings.',
  'Unable to recall sequences of three or more items in {sub} drills; recalls two-item sequences reliably. Detailed session notes record repeated attempts over two weeks with visual cue cards, where performance improved only when the sequence was demonstrated immediately before the attempt and deteriorated again without the demonstration, suggesting a working-memory bottleneck rather than lack of understanding.',
  'Difficulty articulating multi-syllable words during {sub} practice; single-syllable production is clear.',
  'Avoids noisy environments affecting {sub} responses; covers ears and withdraws when sound levels rise.',
  'Counts objects accurately up to ten in {sub} tasks but skips numbers when counting beyond ten.',
  'Holds writing tools with an immature grip during {sub} work; letter formation is inconsistent in size and alignment.',
  'Follows daily routines for {sub} with visual schedule support but needs verbal reminders during transitions.',
];

const ACHIEVED_LEVELS: AchievedLevel[] = ['L1', 'L2', 'L3'];

/**
 * Intervention plan descriptions (reference-style). Plans are assigned to
 * observations upfront, so every mock observation carries one regardless of
 * execution status; the backend may return null where no plan exists.
 */
const INTERVENTION_PLAN_TEMPLATES = [
  'Use turn-taking activities and guided group work to improve eye contact and social interaction skills.',
  'Use emotional identification charts and role-play activities to support appropriate expression of emotions.',
  'Provide balance and coordination exercises through structured physical activities and movement games.',
  'Use activities to improve pencil grip, hand strength and controlled movements (e.g., tracing, beading, clay work).',
  'Provide short, structured tasks with visual cues to improve sustained attention and task completion.',
  'Practise oral storytelling with picture prompts to build sentence formation and expressive vocabulary.',
  'Use sorting and matching games with everyday objects to strengthen categorisation and reasoning skills.',
  'Conduct guided listening walks followed by recall questions to improve auditory memory and sequencing.',
  'Introduce peer-buddy routines during playtime to encourage sharing, waiting for turns and cooperative play.',
  'Use step-by-step visual schedules for classroom routines to reduce transition time and build independence.',
];

/**
 * Deterministic per-teacher student list for the detail drawer (mock only).
 * Seeded from the PI-ID so reopening a drawer always shows the same students.
 * The real backend serves this from the student-detail endpoint.
 *
 * Mock business rules (mirror the documented contract):
 * - Each student gets 1..5 distinct domains (count varies per student), each
 *   with 1..N of its real sub-domains, each with 1..2 observation records.
 * - Observation status is only Executed / Not Started.
 * - Executed observations always carry an achieved L1/L2/L3 marking; Not
 *   Started observations always have null level and null date.
 * - Every observation carries an intervention plan description (plans are
 *   assigned upfront, independent of execution status).
 * - The student's plan figures are DERIVED from the observations so the
 *   header and observation table can never disagree: Plan Shared = number of
 *   sub-domain observations; Plans Executed = those executed; overall
 *   execution status and last execution date follow from the same records.
 * - TEACHER-level figures are likewise derived from the same students
 *   (deriveTeacherFigures): the drawer tiles always equal the sum of the
 *   student rows.
 */
/**
 * Deterministic per-teacher student list for the detail drawer (mock only).
 * Seeded from the PI-ID so reopening a drawer always shows the same students.
 * The real backend serves this from the student-detail endpoint.
 */
export function buildMockStudents(teacher: TeacherPlanExecution): StudentPlanDetail[] {
  const seed = [...teacher.piId].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) * 7919;
  const rnd = mulberry32(seed);

  const STUDENT_FIRST = [
    'Aarav', 'Vivaan', 'Aditya', 'Arjun', 'Sai', 'Ishaan', 'Rohan', 'Kabir',
    'Ananya', 'Diya', 'Myra', 'Aadhya', 'Saanvi', 'Kiara', 'Anika', 'Navya',
  ];
  const STUDENT_LAST = ['Kumar', 'Sharma', 'Singh', 'Verma', 'Gupta', 'Yadav', 'Nair', 'Meena'];

  const students: StudentPlanDetail[] = [];
  const count = teacher.studentsCovered;
  for (let i = 0; i < count; i++) {
    const studentId = `${teacher.piId}-S${pad(i + 1, 3)}`;
    const name = `${STUDENT_FIRST[Math.floor(rnd() * STUDENT_FIRST.length)]} ${STUDENT_LAST[Math.floor(rnd() * STUDENT_LAST.length)]}`;

    // A shuffled subset of 1..5 domains - deliberately different per student.
    const domainPool = [...MOCK_DOMAINS];
    for (let s = domainPool.length - 1; s > 0; s--) {
      const j = Math.floor(rnd() * (s + 1));
      [domainPool[s], domainPool[j]] = [domainPool[j], domainPool[s]];
    }
    const domainCount = 1 + Math.floor(rnd() * domainPool.length);

    let obsSeq = 0;
    const allObservations: StudentObservation[] = [];
    const domains: StudentDomain[] = domainPool.slice(0, domainCount).map((domain) => {
      // 1..N of the domain's real sub-domains, in catalog order.
      const take = 1 + Math.floor(rnd() * domain.subDomains.length);
      const subDomains: StudentSubDomain[] = domain.subDomains.slice(0, take).map((sub) => {
        // 1..2 independent observation records per sub-domain.
        const obsCount = 1 + Math.floor(rnd() * 2);
        const observations: StudentObservation[] = [];
        for (let o = 0; o < obsCount; o++) {
          obsSeq += 1;
          const template =
            OBSERVATION_TEMPLATES[Math.floor(rnd() * OBSERVATION_TEMPLATES.length)];
          const executed = rnd() < 0.7;
          // An executed plan is always marked at some achieved level — the
          // UI would otherwise show Executed rows with an empty level, which
          // reads as broken data.
          const hasLevelMarking = executed;
          const planIndex = Math.floor(rnd() * INTERVENTION_PLAN_TEMPLATES.length);
          observations.push({
            observationId: `${studentId}-O${pad(obsSeq, 2)}`,
            description: template.replaceAll('{sub}', sub.name),
            executionStatus: executed ? 'executed' : 'not_started',
            achievedLevel: hasLevelMarking
              ? ACHIEVED_LEVELS[Math.floor(rnd() * ACHIEVED_LEVELS.length)]
              : null,
            lastMarkedDate: executed ? isoDaysAgo(Math.floor(rnd() * 45), rnd) : null,
            interventionPlanId: `IP-${studentId}-${pad(obsSeq, 2)}`,
            interventionPlanDescription: INTERVENTION_PLAN_TEMPLATES[planIndex],
          });
        }
        allObservations.push(...observations);
        return { subDomainId: sub.id, subDomainName: sub.name, observations };
      });
      return { domainId: domain.id, domainName: domain.name, subDomains };
    });

    // Plan figures are DERIVED from the observation records so the drawer level
    // can never disagree with itself: every sub-domain observation carries its
    // own intervention plan, so Plan Shared = observation count and Plans
    // Executed = observations whose plan was executed.
    const plansAssigned = allObservations.length;
    const plansExecuted = allObservations.filter(
      (observation) => observation.executionStatus === 'executed',
    ).length;
    const executionStatus: ExecutionStatus =
      plansAssigned === 0
        ? 'not_started'
        : plansExecuted === plansAssigned
          ? 'executed'
          : 'in_progress';
    const lastExecutionDate =
      allObservations
        .map((observation) => observation.lastMarkedDate)
        .filter((date): date is string => date !== null)
        .sort()
        .at(-1) ?? null;

    const progressAchieved =
      plansAssigned > 0 ? Math.round((plansExecuted / plansAssigned) * 100) : 0;

    students.push({
      studentId,
      studentName: name,
      className: `Grade ${1 + Math.floor(rnd() * 8)}`,
      plansAssigned,
      plansExecuted,
      executionStatus,
      progressAchieved,
      lastExecutionDate,
      domains,
    });
  }
  return students;
}

// Initialized last: deriveTeacherFigures() calls buildMockStudents(), which
// reads the template constants declared above — an earlier init would hit a
// temporal dead zone reference error.
export const MOCK_TEACHERS: TeacherPlanExecution[] = buildTeachers();
