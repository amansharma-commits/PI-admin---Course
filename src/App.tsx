import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ApplicationLayout } from './layout/ApplicationLayout';
import {
  EXECUTION_REPORT_ROUTE,
  INTERVENTION_EXECUTED_ROUTE,
  REPORT_ROUTE,
  STUDENT_SCREENING_ROUTE,
} from './layout/navigation';
import { NotFoundPage } from './pages/NotFoundPage';
import { PlanExecutionReportPage } from './pages/PlanExecutionReportPage';
import { ScreeningMasterAdvanceReportPage } from './pages/ScreeningMasterAdvanceReportPage';
import { StudentScreeningPage } from './pages/StudentScreeningPage';
import { InterventionPlanExecutedPage } from './pages/InterventionPlanExecutedPage';
import { ToastProvider } from './components/ui/ToastProvider';
import { courseRoutes } from './pages/course/routes';

export function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<ApplicationLayout />}>
            <Route path="/" element={<Navigate to={EXECUTION_REPORT_ROUTE} replace />} />
            <Route path={REPORT_ROUTE} element={<ScreeningMasterAdvanceReportPage />} />
            <Route path={EXECUTION_REPORT_ROUTE} element={<PlanExecutionReportPage />} />
            <Route path={STUDENT_SCREENING_ROUTE} element={<StudentScreeningPage />} />
            <Route path={INTERVENTION_EXECUTED_ROUTE} element={<InterventionPlanExecutedPage />} />
            {/* LMS - Course Management (code-split) */}
            {courseRoutes}
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}
