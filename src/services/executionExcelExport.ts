/**
 * Excel export for the Plan Execution report.
 *
 * Each download is a small workbook that mirrors the drill-down the screen
 * shows: the table you exported plus the level below it.
 *
 *  - User-wise  -> `User-wise` (one row per user) + `Students` (one row per
 *    student under each user - the student list of the detail panel) +
 *    `Observations` (every observation of those students).
 *  - Student-wise -> `Student-wise` (one row per student) + `Observations`
 *    (one row per observation, with domain, sub-domain, intervention plan,
 *    execution status, achieved level and marking date - the observation
 *    tables of the student drawer).
 *
 * Only data the page already holds is written, so the file can never disagree
 * with the screen; the row set is every row matching the active filters and
 * table search, not just the visible page.
 *
 * The workbook is produced by the in-repo `xlsx.ts` writer (no spreadsheet
 * dependency), so the app keeps running on machines that only have the
 * project's own node_modules.
 */

import type {
  StudentExecutionRow,
  TeacherPlanExecution,
  UserType,
} from '../types/executionReport';
import { OBSERVATION_STATUS_LABELS } from '../types/executionReport';
import { getStudentsExecutionList } from './executionReportService';
import { buildXlsxWorkbook, downloadXlsx } from './xlsx';

const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

/** Same rendering as the tables and drawers: 12 Oct 2026. */
function formatIsoDate(value: string | null): string {
  if (!value) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  const [, year, month, day] = match;
  return `${Number(day)} ${MONTHS_SHORT[Number(month) - 1]} ${year}`;
}

function userTypeName(userType: UserType): string {
  if (userType === 'special_educator') return 'Special Educator';
  if (userType === 'professional') return 'Professional';
  return 'Teacher';
}

/** Local yyyy-mm-dd stamp for the file name (no time component). */
function todayStamp(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

function text(value: string | null | undefined): string {
  const trimmed = value?.trim();
  return trimmed ? trimmed : '—';
}

/** Same progress rule as the on-screen bar (backend value, else the ratio). */
function progressPct(student: StudentExecutionRow): number {
  return student.progressAchieved !== undefined
    ? student.progressAchieved
    : student.plansAssigned > 0
      ? Math.round((student.plansExecuted / student.plansAssigned) * 100)
      : 0;
}

/** One worksheet, described independently of the writer implementation. */
export interface ExecutionSheet {
  sheetName: string;
  headers: string[];
  /** Excel column widths, in character units, one per header. */
  widths: number[];
  rows: Array<Array<string | number>>;
  /** Column indexes (0-based) whose text should wrap onto multiple lines. */
  wrapColumns?: number[];
}

export interface ExecutionWorkbook {
  fileName: string;
  sheets: ExecutionSheet[];
}

/**
 * The User-wise table: Name / PI-ID, Contact Info, School / Location,
 * Students Covered, Plans Assigned, Plans Executed.
 */
export function buildUserWiseSheet(teachers: TeacherPlanExecution[]): ExecutionSheet {
  return {
    sheetName: 'User-wise',
    headers: [
      'Name',
      'Role',
      'PI ID',
      'Mobile',
      'Email',
      'School',
      'Block',
      'District',
      'State',
      'Students Covered',
      'Plans Assigned',
      'Plans Executed',
    ],
    widths: [26, 16, 14, 16, 30, 32, 20, 18, 20, 15, 14, 14],
    rows: teachers.map((teacher) => [
      teacher.teacherName,
      userTypeName(teacher.userType),
      teacher.piId,
      text(teacher.mobileNumber),
      text(teacher.emailId),
      teacher.schoolName,
      teacher.blockName,
      teacher.districtName,
      teacher.stateName,
      teacher.studentsCovered,
      teacher.plansAssigned,
      teacher.plansExecuted,
    ]),
  };
}

/**
 * The students listed inside a user's detail panel: one row per student, with
 * the same figures the panel shows ("5 of 11 Plans Executed").
 */
export function buildStudentsSheet(students: StudentExecutionRow[]): ExecutionSheet {
  return {
    sheetName: 'Students',
    headers: [
      'User',
      'User PI ID',
      'Role',
      'Student',
      'Student ID',
      'Class',
      'Plan Shared',
      'Plans Executed',
      'Progress Achieved (%)',
      'Last Execution Date',
      'Identified Domains',
    ],
    widths: [26, 16, 16, 26, 16, 12, 14, 14, 20, 18, 18],
    rows: students.map((student) => [
      student.teacherName,
      student.teacherPiId,
      userTypeName(student.userType),
      student.studentName,
      student.studentId,
      student.className,
      student.plansAssigned,
      student.plansExecuted,
      progressPct(student),
      formatIsoDate(student.lastExecutionDate),
      student.domains.length,
    ]),
  };
}

/**
 * The Student-wise table: Student Details, Assigned User, School / Location,
 * Observations, Plans Executed, Progress Achieved, Last Execution Date.
 */
export function buildStudentWiseSheet(students: StudentExecutionRow[]): ExecutionSheet {
  return {
    sheetName: 'Student-wise',
    headers: [
      'Student',
      'Student ID',
      'Class',
      'Assigned User',
      'Assigned User PI ID',
      'Role',
      'School',
      'Block',
      'District',
      'State',
      'Observations',
      'Plans Executed',
      'Progress Achieved (%)',
      'Last Execution Date',
    ],
    widths: [26, 16, 12, 24, 16, 16, 32, 20, 18, 20, 14, 14, 20, 18],
    rows: students.map((student) => [
      student.studentName,
      student.studentId,
      student.className,
      student.teacherName,
      student.teacherPiId,
      userTypeName(student.userType),
      student.schoolName,
      student.blockName,
      student.districtName,
      student.stateName,
      student.plansAssigned,
      student.plansExecuted,
      progressPct(student),
      formatIsoDate(student.lastExecutionDate),
    ]),
  };
}

/**
 * The observation tables of the student drawer, flattened: one row per
 * observation with its domain, sub-domain, intervention plan, status, achieved
 * level and marking date.
 */
export function buildObservationsSheet(students: StudentExecutionRow[]): ExecutionSheet {
  const rows: Array<Array<string | number>> = [];

  for (const student of students) {
    for (const domain of student.domains) {
      for (const subDomain of domain.subDomains) {
        for (const observation of subDomain.observations) {
          rows.push([
            student.teacherName,
            student.teacherPiId,
            student.studentName,
            student.studentId,
            student.className,
            domain.domainName,
            subDomain.subDomainName,
            observation.description,
            text(observation.interventionPlanDescription),
            OBSERVATION_STATUS_LABELS[observation.executionStatus],
            observation.achievedLevel ?? '—',
            formatIsoDate(observation.lastMarkedDate),
          ]);
        }
      }
    }
  }

  return {
    sheetName: 'Observations',
    headers: [
      'User',
      'User PI ID',
      'Student',
      'Student ID',
      'Class',
      'Domain',
      'Sub-domain',
      'Observation',
      'Intervention Plan',
      'Execution Status',
      'Achieved Level',
      'Marked Date',
    ],
    widths: [22, 14, 22, 14, 10, 24, 22, 60, 60, 16, 14, 16],
    // The two long text columns read better wrapped than clipped.
    wrapColumns: [7, 8],
    rows,
  };
}

/** Writes a multi-sheet workbook to the user's downloads folder. */
async function writeWorkbook(workbook: ExecutionWorkbook): Promise<void> {
  const sheets = workbook.sheets.filter((sheet) => sheet.rows.length > 0);

  if (sheets.length === 0) {
    throw new Error('There are no rows to export for the current filters.');
  }

  const blob = await buildXlsxWorkbook(
    sheets.map((sheet) => ({
      name: sheet.sheetName,
      headers: sheet.headers,
      rows: sheet.rows,
      widths: sheet.widths,
      wrapColumns: sheet.wrapColumns,
    })),
  );

  downloadXlsx(workbook.fileName, blob);
}

/**
 * User-wise workbook: the user table plus everything beneath it - each user's
 * students (the detail panel's list) and their observations.
 */
export async function exportUserWiseExcel(teachers: TeacherPlanExecution[]): Promise<void> {
  const students = getStudentsExecutionList(teachers);

  await writeWorkbook({
    fileName: `PI-Plan-Execution-User-wise-${todayStamp()}.xlsx`,
    sheets: [
      buildUserWiseSheet(teachers),
      buildStudentsSheet(students),
      buildObservationsSheet(students),
    ],
  });
}

/**
 * Student-wise workbook: the student table plus every observation of those
 * students (what the student drawer lists).
 */
export async function exportStudentWiseExcel(students: StudentExecutionRow[]): Promise<void> {
  await writeWorkbook({
    fileName: `PI-Plan-Execution-Student-wise-${todayStamp()}.xlsx`,
    sheets: [buildStudentWiseSheet(students), buildObservationsSheet(students)],
  });
}
