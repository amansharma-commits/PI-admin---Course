/**
 * Teacher-wise Plan Execution report service.
 *
 * Contract (documented in `.env.example`):
 *   GET {VITE_EXEC_REPORT_ENDPOINT}?stateId=&districtId=&blockId=&schoolId=&q=
 *        (empty values = all)
 *   -> { "teachers": [...], "summary": { ... } }   (summary optional)
 *
 * Falls back to the labelled development fixture when no API is configured.
 */
import type {
  ExecutionReportQuery,
  ExecutionReportResult,
  ExecutionSummary,
  StudentExecutionRow,
  StudentPlanDetail,
  TeacherPlanExecution,
} from '../types/executionReport';
import { PLAN_TYPES } from '../types/executionReport';
import {
  ApiConfigError,
  API_BASE_URL,
  EXEC_REPORT_ENDPOINT,
  EXEC_STUDENTS_ENDPOINT,
  USE_MOCK,
} from './config';
import { fetchLookupJson } from './http';
import {
  buildMockStudents,
  MOCK_TEACHERS,
} from './mock/mockExecutionData';

/** Derives the dashboard aggregates from a filtered teacher list. */
export function buildExecutionSummary(teachers: TeacherPlanExecution[]): ExecutionSummary {
  const executed = teachers.filter((t) => t.executionStatus === 'executed').length;
  const inProgress = teachers.filter((t) => t.executionStatus === 'in_progress').length;
  const notStarted = teachers.filter((t) => t.executionStatus === 'not_started').length;

  const planTotals = new Map<string, number>(PLAN_TYPES.map((plan) => [plan, 0]));
  for (const teacher of teachers) {
    for (const [plan, count] of Object.entries(teacher.plansByType)) {
      planTotals.set(plan, (planTotals.get(plan) ?? 0) + count);
    }
  }

  return {
    teachersAssigned: teachers.length,
    plansExecuted: teachers.reduce((sum, t) => sum + t.plansExecuted, 0),
    studentsCovered: teachers.reduce((sum, t) => sum + t.studentsCovered, 0),
    plansShared: teachers.reduce((sum, t) => sum + t.plansAssigned, 0),
    statusBreakdown: { executed, inProgress, notStarted },
    topTeachers: [...teachers]
      .sort((a, b) => b.studentsCovered - a.studentsCovered)
      .slice(0, 5)
      .map(({ piId, teacherName, studentsCovered }) => ({ piId, teacherName, studentsCovered })),
    planStatus: PLAN_TYPES.map((plan) => ({ plan, count: planTotals.get(plan) ?? 0 })),
  };
}

/** Pure client-side filtering used by the development fixture. */
export function filterMockTeachers(query: ExecutionReportQuery): TeacherPlanExecution[] {
  const q = query.teacherQuery.trim().toLowerCase();

  return MOCK_TEACHERS.filter((teacher) => {
    if (query.userType && teacher.userType !== query.userType) return false;
    if (query.stateId && teacher.stateId !== query.stateId) return false;
    if (query.districtId && teacher.districtId !== query.districtId) return false;
    if (query.blockId && teacher.blockId !== query.blockId) return false;
    if (query.schoolId && teacher.schoolId !== query.schoolId) return false;
    if (q) {
      const haystack = `${teacher.teacherName} ${teacher.piId} ${teacher.schoolName} ${teacher.emailId} ${teacher.mobileNumber}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

function mockReport(query: ExecutionReportQuery): Promise<ExecutionReportResult> {
  const teachers = filterMockTeachers(query);
  return new Promise((resolve) => {
    window.setTimeout(() => {
      resolve({ teachers, summary: buildExecutionSummary(teachers) });
    }, 280);
  });
}

function buildApiUrl(query: ExecutionReportQuery): string {
  if (!API_BASE_URL || !EXEC_REPORT_ENDPOINT) {
    throw new ApiConfigError(
      'Execution report API is not configured. Set VITE_API_BASE_URL and VITE_EXEC_REPORT_ENDPOINT in .env (see .env.example).',
    );
  }
  const params = new URLSearchParams();
  if (query.userType) params.set('userType', query.userType);
  if (query.stateId) params.set('stateId', query.stateId);
  if (query.districtId) params.set('districtId', query.districtId);
  if (query.blockId) params.set('blockId', query.blockId);
  if (query.schoolId) params.set('schoolId', query.schoolId);
  if (query.teacherQuery.trim()) params.set('q', query.teacherQuery.trim());
  const qs = params.toString();
  const endpoint = EXEC_REPORT_ENDPOINT;
  return qs ? `${endpoint}${endpoint.includes('?') ? '&' : '?'}${qs}` : endpoint;
}

async function apiReport(
  query: ExecutionReportQuery,
  signal?: AbortSignal,
): Promise<ExecutionReportResult> {
  const payload = await fetchLookupJson(buildApiUrl(query), signal);
  const body = payload as { teachers?: unknown; summary?: unknown };
  if (!Array.isArray(body?.teachers)) {
    throw new ApiConfigError('The execution report API returned an unexpected response.');
  }
  const result: ExecutionReportResult = { teachers: body.teachers as TeacherPlanExecution[] };
  if (body.summary && typeof body.summary === 'object') {
    result.summary = body.summary as ExecutionSummary;
  }
  return result;
}

export function getExecutionReport(
  query: ExecutionReportQuery,
  options: { signal?: AbortSignal } = {},
): Promise<ExecutionReportResult> {
  if (USE_MOCK) {
    if (options.signal?.aborted) {
      return Promise.reject(new DOMException('Aborted', 'AbortError'));
    }
    return mockReport(query);
  }
  return apiReport(query, options.signal);
}

/**
 * Students of one teacher, fetched lazily when the detail drawer opens.
 *
 * Contract (documented in `.env.example`):
 *   GET {VITE_EXEC_STUDENTS_ENDPOINT}?piId=<PI-ID>
 *   -> { "students": [StudentPlanDetail, ...] }
 *   Each student carries its distinct affected domains, each domain its
 *   sub-domains, and each sub-domain its independent observation records
 *   (observationId, full description, Executed/Not Started status, nullable
 *   L1/L2/L3 achieved level, last marked date, intervention plan link).
 *
 * Mock mode derives the hierarchy deterministically from the teacher's PI-ID.
 */
function mockStudents(
  teacher: TeacherPlanExecution,
  signal?: AbortSignal,
): Promise<StudentPlanDetail[]> {
  return new Promise((resolve, reject) => {
    window.setTimeout(() => {
      if (signal?.aborted) {
        reject(new DOMException('Aborted', 'AbortError'));
        return;
      }
      resolve(buildMockStudents(teacher));
    }, 220);
  });
}

async function apiStudents(
  teacher: TeacherPlanExecution,
  signal?: AbortSignal,
): Promise<StudentPlanDetail[]> {
  if (!EXEC_STUDENTS_ENDPOINT) {
    throw new ApiConfigError(
      'Student detail API is not configured. Set VITE_EXEC_STUDENTS_ENDPOINT in .env (see .env.example).',
    );
  }
  const params = new URLSearchParams({ piId: teacher.piId });
  const endpoint = EXEC_STUDENTS_ENDPOINT;
  const payload = await fetchLookupJson(
    `${endpoint}${endpoint.includes('?') ? '&' : '?'}${params.toString()}`,
    signal,
  );
  const body = payload as { students?: unknown };
  if (!Array.isArray(body?.students)) {
    throw new ApiConfigError('The student detail API returned an unexpected response.');
  }
  return body.students as StudentPlanDetail[];
}

export function getTeacherStudents(
  teacher: TeacherPlanExecution,
  options: { signal?: AbortSignal } = {},
): Promise<StudentPlanDetail[]> {
  if (USE_MOCK) {
    if (options.signal?.aborted) {
      return Promise.reject(new DOMException('Aborted', 'AbortError'));
    }
    return mockStudents(teacher, options.signal);
  }
  return apiStudents(teacher, options.signal);
}

/**
 * Returns the flattened list of all students matching the current filtered teachers list.
 */
export function getStudentsExecutionList(
  teachers: TeacherPlanExecution[],
): StudentExecutionRow[] {
  const result: StudentExecutionRow[] = [];
  for (const teacher of teachers) {
    const students = buildMockStudents(teacher);
    for (const student of students) {
      result.push({
        studentId: student.studentId,
        studentName: student.studentName,
        className: student.className,
        teacherPiId: teacher.piId,
        teacherName: teacher.teacherName,
        userType: teacher.userType,
        schoolName: teacher.schoolName,
        stateName: teacher.stateName,
        districtName: teacher.districtName,
        blockName: teacher.blockName,
        plansAssigned: student.plansAssigned,
        plansExecuted: student.plansExecuted,
        executionStatus: student.executionStatus,
        progressAchieved: student.progressAchieved,
        lastExecutionDate: student.lastExecutionDate,
        domains: student.domains,
      });
    }
  }
  return result;
}
