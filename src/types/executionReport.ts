/**
 * Domain types for the Teacher-wise Plan Execution report.
 */

export type ExecutionStatus = 'executed' | 'in_progress' | 'not_started';

export const PLAN_TYPES = ['Plan A', 'Plan B', 'Plan C', 'Plan D'] as const;

export type UserType = 'teacher' | 'special_educator' | 'professional';

export const USER_TYPES = [
  { id: 'teacher', name: 'Teacher' },
  { id: 'special_educator', name: 'Special Educator' },
  { id: 'professional', name: 'Professional' },
] as const;

export interface TeacherPlanExecution {
  piId: string;
  teacherName: string;
  userType: UserType;
  mobileNumber: string;
  emailId: string;
  stateId: string;
  stateName: string;
  districtId: string;
  districtName: string;
  blockId: string;
  blockName: string;
  schoolId: string;
  schoolName: string;
  inputLevelId: 'L1' | 'L2' | 'L3';
  certificateHolder: boolean;
  studentsCovered: number;
  plansAssigned: number;
  plansExecuted: number;
  /** Plans assigned per plan type (sums to plansAssigned). */
  plansByType: Record<string, number>;
  executionStatus: ExecutionStatus;
  /** ISO date (yyyy-mm-dd) or null when nothing was executed yet. */
  lastExecutionDate: string | null;
}

/**
 * Observation-level execution status. Only these two values exist at the
 * observation level - there is intentionally no "In Progress" here. (The
 * teacher-level `ExecutionStatus` is a separate pre-existing aggregate and is
 * unchanged.)
 */
export type ObservationExecutionStatus = 'executed' | 'not_started';

/** Achieved level from a valid observation-level marking record. */
export type AchievedLevel = 'L1' | 'L2' | 'L3';

export interface StudentObservation {
  observationId: string;
  /** Full text - the UI must always render it complete, never truncated. */
  description: string;
  executionStatus: ObservationExecutionStatus;
  /**
   * Level from the observation's marking record, or null when the observation
   * has not been marked. An Executed observation without a marking record
   * keeps achievedLevel null - it is never inferred from the status.
   */
  achievedLevel: AchievedLevel | null;
  /** ISO date (yyyy-mm-dd) of the marking/execution record, if available. */
  lastMarkedDate: string | null;
  /**
   * Associated intervention plan id (relationship preserved in the model).
   */
  interventionPlanId: string | null;
  /**
   * Intervention plan description for this observation, where available.
   * Rendered in full in the observation table; null renders as an empty value.
   */
  interventionPlanDescription: string | null;
}

export interface StudentSubDomain {
  subDomainId: string;
  subDomainName: string;
  observations: StudentObservation[];
}

export interface StudentDomain {
  domainId: string;
  domainName: string;
  subDomains: StudentSubDomain[];
}

/** One student under a teacher's intervention, shown in the detail drawer. */
export interface StudentPlanDetail {
  studentId: string;
  studentName: string;
  /** e.g. "Class 5 - A". */
  className: string;
  plansAssigned: number;
  plansExecuted: number;
  executionStatus: ExecutionStatus;
  /** Percentage (0-100) or null calculated by backend */
  progressAchieved?: number;
  /** ISO date (yyyy-mm-dd) or null when nothing was executed yet. */
  lastExecutionDate: string | null;
  /**
   * Distinct domains with identified problems for this student. Every entry
   * holds at least one sub-domain with at least one observation record, so the
   * affected-domain count is simply `domains.length` - never derived from
   * sub-domain or observation counts.
   */
  domains: StudentDomain[];
}

/** Flat row for the Student-Wise Plan Execution view. */
export interface StudentExecutionRow {
  studentId: string;
  studentName: string;
  className: string;
  teacherPiId: string;
  teacherName: string;
  userType: UserType;
  schoolName: string;
  stateName: string;
  districtName: string;
  blockName: string;
  plansAssigned: number;
  plansExecuted: number;
  executionStatus: ExecutionStatus;
  /** Percentage (0-100) or null if provided directly by backend */
  progressAchieved?: number;
  lastExecutionDate: string | null;
  domains: StudentDomain[];
}

export interface ExecutionStatusBreakdown {
  executed: number;
  inProgress: number;
  notStarted: number;
}

/** Aggregates derived from the filtered teacher rows. */
export interface ExecutionSummary {
  teachersAssigned: number;
  /** Total plans executed across teachers (sum of plansExecuted). */
  plansExecuted: number;
  /** Unique students - backend computes this exactly; the mock estimates it. */
  studentsCovered: number;
  /** Total plans shared to teachers (sum of plansAssigned). */
  plansShared: number;
  statusBreakdown: ExecutionStatusBreakdown;
  topTeachers: Array<{ piId: string; teacherName: string; studentsCovered: number }>;
  planStatus: Array<{ plan: string; count: number }>;
}

/** Filters of the report header. Empty string = all. */
export interface ExecutionReportQuery {
  stateId: string;
  districtId: string;
  blockId: string;
  schoolId: string;
  userType: string;
  /** Free-text search over teacher name, PI-ID, school, email and mobile. */
  teacherQuery: string;
}

export const EMPTY_EXECUTION_QUERY: ExecutionReportQuery = {
  stateId: '',
  districtId: '',
  blockId: '',
  schoolId: '',
  userType: '',
  teacherQuery: '',
};

export interface ExecutionReportResult {
  teachers: TeacherPlanExecution[];
  /**
   * Optional server-provided summary. When absent (mock/dev), the UI derives
   * the aggregates from `teachers` via `buildExecutionSummary`.
   */
  summary?: ExecutionSummary;
}

export const EXECUTION_STATUS_LABELS: Record<ExecutionStatus, string> = {
  executed: 'Executed',
  in_progress: 'In Progress',
  not_started: 'Not Started',
};

/** Labels for the observation-level statuses (Executed / Not Started only). */
export const OBSERVATION_STATUS_LABELS: Record<ObservationExecutionStatus, string> = {
  executed: 'Executed',
  not_started: 'Not Started',
};

/** Status badge classes for observation rows — the student and teacher drawers
 *  render the very same badge, so the two tables cannot drift apart. */
export const OBSERVATION_STATUS_CLASSES: Record<ObservationExecutionStatus, string> = {
  executed: 'obs-badge is-executed',
  not_started: 'obs-badge is-not-started',
};
