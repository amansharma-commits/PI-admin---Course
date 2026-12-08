import { lazy, Suspense } from 'react';
import type { ComponentType, LazyExoticComponent } from 'react';
import { Navigate, Route, useParams } from 'react-router-dom';
import { COURSES_ROUTE } from '../../layout/navigation';
import { RouteLoading } from './RouteLoading';

/**
 * LMS Course Management routes (BRD section 4-6):
 *
 *   /               dashboard              /:id                  Course Overview (hub)
 *   /:id/settings   Course Settings        /:id/builder          Course Builder
 *   /:id/preview    learner preview
 *
 * Every screen is code-split so the existing PI Admin report screens do not
 * download the course builder.
 */

function named<K extends string>(loader: () => Promise<{ [P in K]: ComponentType }>, name: K): LazyExoticComponent<ComponentType> {
  return lazy(() => loader().then((module) => ({ default: module[name] })));
}

const CourseDashboardPage = named(() => import('./CourseDashboardPage'), 'CourseDashboardPage');
const CreateCoursePage = named(() => import('./CreateCoursePage'), 'CreateCoursePage');
const CourseWorkspace = named(() => import('./CourseWorkspace'), 'CourseWorkspace');
const OverviewPage = named(() => import('./OverviewPage'), 'OverviewPage');
const SettingsLayout = named(() => import('./settings/SettingsLayout'), 'SettingsLayout');
const GeneralSettings = named(() => import('./settings/GeneralSettings'), 'GeneralSettings');
const ProgressionSettings = named(() => import('./settings/ProgressionSettings'), 'ProgressionSettings');
const AssessmentSettings = named(() => import('./settings/AssessmentSettings'), 'AssessmentSettings');
const FeedbackSettings = named(() => import('./settings/FeedbackSettings'), 'FeedbackSettings');
const CertificatesSettings = named(() => import('./settings/CertificatesSettings'), 'CertificatesSettings');
const AvailabilitySettings = named(() => import('./settings/AvailabilitySettings'), 'AvailabilitySettings');
const StructureTab = named(() => import('./StructureTab'), 'StructureTab');
const WelcomePage = named(() => import('./WelcomePage'), 'WelcomePage');
const ChapterBuilderPage = named(() => import('./ChapterBuilderPage'), 'ChapterBuilderPage');
const AssessmentBuilderPage = named(() => import('./AssessmentBuilderPage'), 'AssessmentBuilderPage');
const FeedbackEditorPage = named(() => import('./FeedbackEditorPage'), 'FeedbackEditorPage');
const PreviewTab = named(() => import('./PreviewTab'), 'PreviewTab');

function load(Component: LazyExoticComponent<ComponentType>) {
  return (
    <Suspense fallback={<RouteLoading />}>
      <Component />
    </Suspense>
  );
}

/** Old tab links (bookmarks, messages) forward to the matching page. */
function Legacy({ to }: { to: string }) {
  const { courseId = '' } = useParams();
  return <Navigate to={`${COURSES_ROUTE}/${courseId}/${to}`} replace />;
}

/** Route elements for the Course Management module (rendered inside ApplicationLayout). */
export const courseRoutes = (
  <>
    <Route path={COURSES_ROUTE} element={load(CourseDashboardPage)} />
    <Route path={`${COURSES_ROUTE}/new`} element={load(CreateCoursePage)} />
    <Route path={`${COURSES_ROUTE}/:courseId`} element={load(CourseWorkspace)}>
      <Route index element={load(OverviewPage)} />

      <Route path="settings" element={load(SettingsLayout)}>
        <Route index element={<Navigate to="general" replace />} />
        <Route path="general" element={load(GeneralSettings)} />
        <Route path="progression" element={load(ProgressionSettings)} />
        <Route path="assessments" element={load(AssessmentSettings)} />
        <Route path="feedback" element={load(FeedbackSettings)} />
        <Route path="certificates" element={load(CertificatesSettings)} />
        <Route path="availability" element={load(AvailabilitySettings)} />
      </Route>

      <Route path="builder" element={load(StructureTab)} />
      <Route path="builder/welcome" element={load(WelcomePage)} />
      <Route path="builder/chapters/:chapterId" element={load(ChapterBuilderPage)} />
      <Route path="builder/assessments/:assessmentId" element={load(AssessmentBuilderPage)} />
      <Route path="builder/feedback/course" element={load(FeedbackEditorPage)} />
      <Route path="builder/feedback/module/:moduleId" element={load(FeedbackEditorPage)} />
      <Route path="builder/feedback/chapter/:chapterId" element={load(FeedbackEditorPage)} />

      <Route path="preview" element={load(PreviewTab)} />

      {/* Earlier tab names still resolve. */}
      <Route path="details" element={<Legacy to="settings/general" />} />
      <Route path="basics" element={<Legacy to="settings/general" />} />
      <Route path="introduction" element={<Legacy to="builder/welcome" />} />
      <Route path="structure" element={<Legacy to="builder" />} />
      <Route path="content" element={<Legacy to="builder" />} />
      <Route path="progression" element={<Legacy to="settings/progression" />} />
      <Route path="path" element={<Legacy to="settings/progression" />} />
      <Route path="certificates" element={<Legacy to="settings/certificates" />} />
      <Route path="access" element={<Legacy to="settings/availability" />} />
      <Route path="publish" element={<Legacy to="settings/availability" />} />
    </Route>
  </>
);
