import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, ChevronRight, Save } from 'lucide-react';
import type { Course } from '../../types/course';
import { COURSES_ROUTE } from '../../layout/navigation';
import { createEmptyCourse } from '../../services/course/factories';
import { saveCourse, StorageFullError } from '../../services/course/courseStore';
import type { DetailsErrors } from '../../services/course/courseValidation';
import { validateDetails } from '../../services/course/courseValidation';
import { Button } from '../../components/ui/Button';
import { useToast } from '../../components/ui/toastContext';
import { CourseDetailsForm } from '../../components/course/CourseDetailsForm';
import { ConfirmDialog } from '../../components/course/ui/Modal';
import { PageIntro } from '../../components/course/StepIntro';

/** Screen 02 - guided course creation (step 1 of the builder). */
export function CreateCoursePage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [course, setCourse] = useState<Course>(createEmptyCourse);
  const [errors, setErrors] = useState<DetailsErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const touched = course.name || course.description || course.category || course.audiences.length || course.thumbnail;

  const handleChange = (patch: Partial<Course>) => {
    const next = { ...course, ...patch };
    setCourse(next);
    // After the first submit, re-validate live so errors clear as they are fixed.
    if (submitted) setErrors(validateDetails(next));
  };

  const create = (mode: 'draft' | 'continue') => {
    setSubmitted(true);
    const all = validateDetails(course);
    // A draft only needs a name; continuing into the builder needs everything.
    const relevant: DetailsErrors = mode === 'draft' ? (all.name ? { name: all.name } : {}) : all;
    setErrors(relevant);
    if (Object.keys(relevant).length > 0) {
      toast.push({ variant: 'error', title: 'Check the highlighted fields', description: mode === 'draft' ? 'A draft needs at least a course name.' : undefined });
      return;
    }

    const introduction = {
      ...course.introduction,
      title: `Welcome to ${course.name.trim()}`,
      overview: course.description,
      objectives: course.objectives,
      durationLabel: '',
    };
    try {
      const saved = saveCourse({ ...course, name: course.name.trim(), introduction });
      toast.push({ variant: 'success', title: mode === 'draft' ? 'Draft saved' : 'Course created', description: saved.name });
      navigate(mode === 'draft' ? COURSES_ROUTE : `${COURSES_ROUTE}/${saved.id}`);
    } catch (error) {
      toast.push({ variant: 'error', title: 'Could not save', description: error instanceof StorageFullError ? error.message : 'Please try again.' });
    }
  };

  return (
    <div className="page cm-create">
      <nav className="cm-breadcrumb" aria-label="Breadcrumb">
        <Link to={COURSES_ROUTE}>Course Management</Link>
        <ChevronRight size={14} aria-hidden="true" />
        <span aria-current="page">Create course</span>
      </nav>

      <header className="page-header">
        <div className="page-header__text">
          <h1 className="page-header__title">Create New Course</h1>
          <p className="page-header__subtitle">Your work is saved as a draft, so you can stop and come back any time.</p>
        </div>
      </header>


      <PageIntro eyebrow="New course" title="Tell us about the course" text="Only the course name is needed to save a draft. You can add modules, quizzes, settings and certificates from the course overview." />

      <CourseDetailsForm course={course} onChange={handleChange} errors={errors} />

      <footer className="cm-step-footer">
        <Button variant="secondary" onClick={() => (touched ? setConfirmCancel(true) : navigate(COURSES_ROUTE))}>
          Cancel
        </Button>
        <div className="cm-step-footer__right">
          <Button variant="secondary" icon={<Save size={16} aria-hidden="true" />} onClick={() => create('draft')}>
            Save as Draft
          </Button>
          <Button onClick={() => create('continue')}>
            Create and open
            <ArrowRight size={16} aria-hidden="true" />
          </Button>
        </div>
      </footer>

      <p className="cm-footnote">
        <Check size={14} aria-hidden="true" /> New courses are saved as drafts. Nothing is visible to learners until you publish.
      </p>

      <ConfirmDialog
        open={confirmCancel}
        title="Leave without saving?"
        message="The course details you entered will be lost."
        confirmLabel="Leave"
        onConfirm={() => navigate(COURSES_ROUTE)}
        onCancel={() => setConfirmCancel(false)}
      />
    </div>
  );
}
