import { useMemo } from 'react';
import { CourseDetailsForm } from '../../../components/course/CourseDetailsForm';
import { PageIntro } from '../../../components/course/StepIntro';
import { validateDetails } from '../../../services/course/courseValidation';
import { useWorkspace } from '../workspaceContext';

/** BRD 6.3 FR-010/011 - general course information and target roles. */
export function GeneralSettings() {
  const { course, patch } = useWorkspace();
  const errors = useMemo(() => validateDetails(course), [course]);
  return (
    <div className="cm-stack cm-stack--lg">
      <PageIntro
        eyebrow="Course settings · General information"
        title="What the course is, and who it is for"
        text="This is what learners see in the course list. The target roles also decide who can find and join the course."
      />
      <CourseDetailsForm course={course} onChange={patch} errors={errors} />
    </div>
  );
}
