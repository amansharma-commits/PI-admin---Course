import { useCallback, useEffect, useMemo, useState } from 'react';
import { BarChart3, ClipboardList, RefreshCw, UserCheck, Users } from 'lucide-react';
import { useDependentOptions } from '../hooks/useDependentOptions';
import {
  getBlocks,
  getDistricts,
  getSchools,
  getStates,
} from '../services/reportLookupService';
import { getExecutionReport, buildExecutionSummary, getStudentsExecutionList } from '../services/executionReportService';
import { exportStudentWiseExcel, exportUserWiseExcel } from '../services/executionExcelExport';
import { toErrorMessage, USE_MOCK } from '../services/config';
import { ExecutionReportFilters } from '../components/execution/ExecutionReportFilters';
import { ExecutionStatusDonut } from '../components/execution/ExecutionStatusDonut';
import { KpiCard } from '../components/execution/KpiCard';
import { PlanStatusPanel } from '../components/execution/PlanStatusPanel';
import { StudentDetailDrawer } from '../components/execution/StudentDetailDrawer';
import { StudentExecutionTable } from '../components/execution/StudentExecutionTable';
import { TeacherDetailDrawer } from '../components/execution/TeacherDetailDrawer';
import { TeacherExecutionTable } from '../components/execution/TeacherExecutionTable';
import { TeacherSummaryPanel } from '../components/execution/TeacherSummaryPanel';
import { Button } from '../components/ui/Button';
import type {
  ExecutionReportQuery,
  ExecutionSummary,
  StudentExecutionRow,
  TeacherPlanExecution,
} from '../types/executionReport';
import { EMPTY_EXECUTION_QUERY } from '../types/executionReport';

const SEARCH_DEBOUNCE_MS = 300;
/**
 * The three chart panels (Execution Status / Teacher Execution Summary /
 * Intervention Plan Status) are temporarily hidden. Set to true to restore.
 */
const SHOW_CHART_PANELS = false;
const SUMMARY_PREVIEW_COUNT = 5;
const SUMMARY_EXPANDED_COUNT = 15;

/** Cascading resets so a parent change never leaves a stale child value. */
const DEPENDENT_RESETS: Partial<Record<keyof ExecutionReportQuery, (keyof ExecutionReportQuery)[]>> = {
  stateId: ['districtId', 'blockId', 'schoolId'],
  districtId: ['blockId', 'schoolId'],
  blockId: ['schoolId'],
};

interface LoadedReport {
  key: string;
  teachers: TeacherPlanExecution[];
  summary?: ExecutionSummary;
  error: string | null;
}

export function PlanExecutionReportPage() {
  // Pending form values (locations / certificate). Applied only on Search.
  const [query, setQuery] = useState<ExecutionReportQuery>(EMPTY_EXECUTION_QUERY);
  // Free-text from the table search box, debounced and applied live.
  const [searchText, setSearchText] = useState('');
  const [debouncedText, setDebouncedText] = useState('');
  // The filter set currently backing the report; set on Search / Enter.
  const [appliedFilters, setAppliedFilters] = useState<ExecutionReportQuery>(
    EMPTY_EXECUTION_QUERY,
  );
  const [loaded, setLoaded] = useState<LoadedReport | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [pageState, setPageState] = useState({ key: '', page: 1 });
  const [pageSize, setPageSize] = useState(10);
  const [showAllTop, setShowAllTop] = useState(false);
  const [selectedTeacher, setSelectedTeacher] = useState<TeacherPlanExecution | null>(null);

  const states = useDependentOptions(getStates, null, true);
  const districts = useDependentOptions(getDistricts, query.stateId, Boolean(query.stateId));
  const blocks = useDependentOptions(getBlocks, query.districtId, Boolean(query.districtId));
  const schools = useDependentOptions(getSchools, query.blockId, Boolean(query.blockId));

  // Debounce the free-text box; the rest waits for Search.
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedText(searchText), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchText]);

  const appliedQuery: ExecutionReportQuery = useMemo(
    () => ({ ...appliedFilters, teacherQuery: debouncedText }),
    [appliedFilters, debouncedText],
  );

  // Applies the pending dropdown filters (Search click or Enter in the form).
  const handleSearch = useCallback(() => {
    setAppliedFilters((current) => {
      const { teacherQuery: _ignored, ...filters } = query;
      void _ignored;
      // Identity-return when nothing actually changed avoids a pointless refetch.
      return JSON.stringify(current) === JSON.stringify(filters)
        ? current
        : (filters as ExecutionReportQuery);
    });
    setShowAllTop(false);
  }, [query]);

  // Identifies the current filter set (+ manual retries). Data that belongs to
  // a different key is treated as loading and discarded during render.
  const requestKey = `${JSON.stringify(appliedQuery)}#${reloadKey}`;

  useEffect(() => {
    const controller = new AbortController();

    getExecutionReport(appliedQuery, { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        setLoaded({
          key: requestKey,
          teachers: result.teachers,
          summary: result.summary,
          error: null,
        });
      })
      .catch((caught: unknown) => {
        if (controller.signal.aborted) return;
        setLoaded({
          key: requestKey,
          teachers: [],
          error: toErrorMessage(caught, 'Could not load the report. Please try again.'),
        });
      });

    return () => controller.abort();
  }, [appliedQuery, requestKey]);

  const isCurrent = loaded !== null && loaded.key === requestKey;
  const loading = !isCurrent;
  const error = isCurrent ? loaded.error : null;
  // Memoised so the stable [] reference doesn't invalidate downstream memos
  // on every render while the report is loading.
  const teachers = useMemo(
    () => (isCurrent ? loaded.teachers : []),
    [isCurrent, loaded],
  );

  const handleFilterChange = useCallback((key: keyof ExecutionReportQuery, value: string) => {
    setQuery((current) => {
      const next = { ...current, [key]: value } as ExecutionReportQuery;
      for (const dependent of DEPENDENT_RESETS[key] ?? []) {
        next[dependent] = '';
      }
      return next;
    });

    // When an active filter is cleared via the inline 'x' button (value === ''),
    // immediately re-apply the filters so the report data updates automatically.
    if (value === '') {
      setAppliedFilters((current) => {
        if (!current[key]) return current;
        const next = { ...current, [key]: '' } as ExecutionReportQuery;
        for (const dependent of DEPENDENT_RESETS[key] ?? []) {
          next[dependent] = '';
        }
        return next;
      });
    }

    setShowAllTop(false);
  }, []);

  const handleClearFilters = useCallback(() => {
    setQuery(EMPTY_EXECUTION_QUERY);
    setAppliedFilters(EMPTY_EXECUTION_QUERY);
    setShowAllTop(false);
  }, []);

  // Pagination resets to the first page whenever the data set changes
  // (derived during render - the stored page only counts when its key matches).
  const dataKey = `${requestKey}|${pageSize}`;
  const [reportView, setReportView] = useState<'teacher' | 'student'>('teacher');
  const [studentPageState, setStudentPageState] = useState({ key: '', page: 1 });
  const [studentPageSize, setStudentPageSize] = useState(10);
  const [studentSearchText, setStudentSearchText] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<StudentExecutionRow | null>(null);

  // Excel export state: which table is currently downloading (spinner) and the
  // last failure, tagged with the tab it belongs to.
  const [exportingTable, setExportingTable] = useState<'teacher' | 'student' | null>(null);
  const [exportError, setExportError] = useState<{
    view: 'teacher' | 'student';
    message: string;
  } | null>(null);

  // Derive flattened student list from the loaded teachers
  const allStudents = useMemo(() => {
    return getStudentsExecutionList(teachers);
  }, [teachers]);

  // Filter students by table search box
  const filteredStudents = useMemo(() => {
    const q = studentSearchText.trim().toLowerCase();
    if (!q) return allStudents;
    return allStudents.filter(
      (s) =>
        s.studentName.toLowerCase().includes(q) ||
        s.studentId.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q) ||
        s.teacherName.toLowerCase().includes(q) ||
        s.teacherPiId.toLowerCase().includes(q) ||
        s.schoolName.toLowerCase().includes(q) ||
        s.districtName.toLowerCase().includes(q),
    );
  }, [allStudents, studentSearchText]);

  const studentDataKey = `${requestKey}|${studentPageSize}|${studentSearchText}`;
  const studentPage = studentPageState.key === studentDataKey ? studentPageState.page : 1;
  const setStudentPage = (next: number) =>
    setStudentPageState({ key: studentDataKey, page: next });

  const studentPageCount = Math.max(1, Math.ceil(filteredStudents.length / studentPageSize));
  const safeStudentPage = Math.min(studentPage, studentPageCount);
  const studentPageRows = filteredStudents.slice(
    (safeStudentPage - 1) * studentPageSize,
    safeStudentPage * studentPageSize,
  );

  // Each handler exports the full row set behind its table (all rows matching
  // the active filters), never just the page that happens to be visible.
  const handleExportTeachers = useCallback(() => {
    setExportError(null);
    setExportingTable('teacher');
    void exportUserWiseExcel(teachers)
      .catch((caught) =>
        setExportError({
          view: 'teacher',
          message: toErrorMessage(caught, 'Could not export the user table. Please try again.'),
        }),
      )
      .finally(() => setExportingTable(null));
  }, [teachers]);

  const handleExportStudents = useCallback(() => {
    setExportError(null);
    setExportingTable('student');
    void exportStudentWiseExcel(filteredStudents)
      .catch((caught) =>
        setExportError({
          view: 'student',
          message: toErrorMessage(caught, 'Could not export the student table. Please try again.'),
        }),
      )
      .finally(() => setExportingTable(null));
  }, [filteredStudents]);

  const page = pageState.key === dataKey ? pageState.page : 1;
  const setPage = (next: number) => setPageState({ key: dataKey, page: next });

  const summary = (isCurrent ? loaded.summary : undefined) ?? buildExecutionSummary(teachers);
  const rankedTeachers = [...teachers]
    .sort((a, b) => b.studentsCovered - a.studentsCovered)
    .slice(0, showAllTop ? SUMMARY_EXPANDED_COUNT : SUMMARY_PREVIEW_COUNT);

  const pageCount = Math.max(1, Math.ceil(teachers.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pageRows = teachers.slice((safePage - 1) * pageSize, safePage * pageSize);

  const userTypeConfig = {
    teacher: {
      label: 'Total Teachers',
      caption: 'Teachers under intervention',
      roleSingular: 'teacher',
      rolePlural: 'teachers',
    },
    special_educator: {
      label: 'Total Special Educators',
      caption: 'Special educators under intervention',
      roleSingular: 'special educator',
      rolePlural: 'special educators',
    },
    professional: {
      label: 'Total Professionals',
      caption: 'Professionals under intervention',
      roleSingular: 'professional',
      rolePlural: 'professionals',
    },
  } as const;

  const activeUserType = appliedFilters.userType as keyof typeof userTypeConfig;
  const userKpiLabel = userTypeConfig[activeUserType]?.label ?? 'Total Users';
  const userKpiCaption = userTypeConfig[activeUserType]?.caption ?? 'Users under intervention';
  const roleNoun = userTypeConfig[activeUserType]?.roleSingular ?? 'user';
  const roleNounPlural = userTypeConfig[activeUserType]?.rolePlural ?? 'users';

  return (
    <div className="page">
      <header className="page-header">
        <div className="page-header__text">
          <h1 className="page-header__title">Plan Execution Report</h1>
          <p className="page-header__subtitle">
            Track {roleNoun}-wise and student-wise intervention plan execution across locations.
          </p>
        </div>

        {/* View Toggle: User-wise vs Student-wise on top right of the page header */}
        <div className="exec-view-tabs" role="tablist" aria-label="Report view selection">
          <button
            type="button"
            role="tab"
            aria-selected={reportView === 'teacher'}
            className={`exec-view-tab ${reportView === 'teacher' ? 'is-active' : ''}`}
            onClick={() => setReportView('teacher')}
          >
            <span>User-wise</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={reportView === 'student'}
            className={`exec-view-tab ${reportView === 'student' ? 'is-active' : ''}`}
            onClick={() => setReportView('student')}
          >
            <span>Student-wise</span>
          </button>
        </div>
      </header>

      <div className="exec-page">
        <ExecutionReportFilters
          query={query}
          onChange={handleFilterChange}
          onSearch={handleSearch}
          onClear={handleClearFilters}
          searching={loading}
          lookups={{ states, districts, blocks, schools }}
        />

        {error ? (
          <section className="exec-error" role="alert">
            <p>{error}</p>
            <Button
              variant="secondary"
              icon={<RefreshCw size={15} aria-hidden="true" />}
              onClick={() => setReloadKey((key) => key + 1)}
            >
              Retry
            </Button>
          </section>
        ) : null}

        <section className={`kpi-grid ${reportView === 'student' ? 'kpi-grid--3-cols' : ''}`} aria-label="Key figures">
          {reportView === 'teacher' && (
            <KpiCard
              icon={Users}
              tone="blue"
              label={userKpiLabel}
              value={summary.teachersAssigned}
              caption={userKpiCaption}
              loading={loading}
            />
          )}
          <KpiCard
            icon={BarChart3}
            tone="purple"
            label="Total Students"
            value={summary.studentsCovered}
            caption="Students under intervention"
            loading={loading}
          />
          <KpiCard
            icon={ClipboardList}
            tone="red"
            label={reportView === 'student' ? 'Observations' : 'Plan Shared'}
            value={summary.plansShared}
            caption={reportView === 'student' ? 'Total identified observations' : `Plans shared to ${roleNounPlural}`}
            loading={loading}
          />
          <KpiCard
            icon={UserCheck}
            tone="green"
            label="Plans Executed"
            value={summary.plansExecuted}
            caption="Plans marked with achieved level"
            loading={loading}
          />
        </section>

        {SHOW_CHART_PANELS ? (
          <section className="exec-panels" aria-label="Execution charts">
            <article className="exec-panel">
              <h2 className="exec-panel__title">Execution Status (Users)</h2>
              <ExecutionStatusDonut
                total={summary.teachersAssigned}
                breakdown={summary.statusBreakdown}
                loading={loading}
              />
            </article>

            <article className="exec-panel">
              <div className="exec-panel__head">
                <h2 className="exec-panel__title">User Execution Summary</h2>
                <button
                  type="button"
                  className="link-button"
                  onClick={() => setShowAllTop((current) => !current)}
                  disabled={teachers.length <= SUMMARY_PREVIEW_COUNT}
                >
                  {showAllTop ? 'View Less' : 'View All'}
                </button>
              </div>
              <TeacherSummaryPanel
                teachers={rankedTeachers}
                total={teachers.length}
                loading={loading}
              />
            </article>

            <article className="exec-panel">
              <h2 className="exec-panel__title">Intervention Plan Status</h2>
              <PlanStatusPanel planStatus={summary.planStatus} loading={loading} />
            </article>
          </section>
        ) : null}


        {exportError && exportError.view === reportView ? (
          <p className="exec-export-error" role="alert">
            {exportError.message}
          </p>
        ) : null}

        {reportView === 'teacher' ? (
          <TeacherExecutionTable
            teachers={pageRows}
            total={teachers.length}
            page={safePage}
            pageSize={pageSize}
            search={searchText}
            loading={loading}
            onSearchChange={setSearchText}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            onView={setSelectedTeacher}
            onExport={handleExportTeachers}
            exporting={exportingTable === 'teacher'}
          />
        ) : (
          <StudentExecutionTable
            students={studentPageRows}
            total={filteredStudents.length}
            page={safeStudentPage}
            pageSize={studentPageSize}
            search={studentSearchText}
            loading={loading}
            userTypeLabel={
              appliedFilters.userType
                ? activeUserType === 'special_educator'
                  ? 'Special Educator'
                  : activeUserType === 'professional'
                    ? 'Professional'
                    : 'Teacher'
                : undefined
            }
            onSearchChange={setStudentSearchText}
            onPageChange={setStudentPage}
            onPageSizeChange={setStudentPageSize}
            onView={setSelectedStudent}
            onExport={handleExportStudents}
            exporting={exportingTable === 'student'}
          />
        )}

        {USE_MOCK ? (
          <p className="exec-mock-note">
            Development build: figures come from labelled mock data until the execution report API
            is connected.
          </p>
        ) : null}
      </div>

      <TeacherDetailDrawer teacher={selectedTeacher} onClose={() => setSelectedTeacher(null)} />
      <StudentDetailDrawer student={selectedStudent} onClose={() => setSelectedStudent(null)} />
    </div>
  );
}
