import { Link } from 'react-router-dom';
import { CheckCircle2, Info, MessageSquare, ShieldCheck } from 'lucide-react';
import { COURSES_ROUTE } from '../../../layout/navigation';
import { FEEDBACK_POLICY } from '../../../services/course/feedback';
import { feedbackOwnerPath } from '../../../services/course/courseValidation';
import type { FeedbackOwner } from '../../../types/course';
import { SectionCard } from '../../../components/course/ui/CourseBadges';
import { PageIntro } from '../../../components/course/StepIntro';
import { useWorkspace } from '../workspaceContext';

/** BRD 6.6 / FR-015 - feedback policy and where feedback is placed. */
export function FeedbackSettings() {
  const { course } = useWorkspace();
  const base = `${COURSES_ROUTE}/${course.id}`;

  const rows: { owner: FeedbackOwner; label: string; kind: string; form: { enabled: boolean; questions: unknown[] } | null }[] = [
    { owner: { kind: 'course' }, label: 'Whole course', kind: 'Course feedback', form: course.feedback },
    ...course.modules.map((module, index) => ({
      owner: { kind: 'module' as const, moduleId: module.id },
      label: `Module ${index + 1}: ${module.title}`,
      kind: 'Module feedback',
      form: module.feedback,
    })),
    ...course.modules.flatMap((module) =>
      module.chapters.map((chapter) => ({
        owner: { kind: 'chapter' as const, chapterId: chapter.id },
        label: `${module.title} › ${chapter.title}`,
        kind: 'Chapter feedback',
        form: chapter.feedback,
      })),
    ),
  ];

  return (
    <div className="cm-stack cm-stack--lg">
      <PageIntro
        eyebrow="Course settings · Feedback policy"
        title="Feedback is optional and never scored"
        text="Feedback can be added to the course, to any module and to any chapter. Learners can submit it or skip it."
      />

      <div className="cm-callout cm-callout--success">
        <ShieldCheck size={16} aria-hidden="true" />
        <div className="cm-small">
          <p className="cm-callout__title">Policy</p>
          <p>{FEEDBACK_POLICY}</p>
          <p>Skipped feedback is recorded as skipped, not as unfinished work. Submitted and skipped feedback are reported separately from quiz results.</p>
        </div>
      </div>

      <SectionCard title="Where feedback is placed" description="Turn feedback on for a part of the course by opening it and adding questions.">
        <div className="exec-table-scroll cm-table-wrap">
          <table className="cm-table">
            <thead>
              <tr>
                <th scope="col">Place</th>
                <th scope="col">Type</th>
                <th scope="col">Status</th>
                <th scope="col">Questions</th>
                <th scope="col" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label + row.kind}>
                  <td>
                    <strong>{row.label}</strong>
                  </td>
                  <td>{row.kind}</td>
                  <td>
                    {row.form ? (
                      row.form.enabled ? (
                        <span className="cm-ready-pill">
                          <CheckCircle2 size={13} aria-hidden="true" /> On
                        </span>
                      ) : (
                        <span className="cm-pill">Off</span>
                      )
                    ) : (
                      <span className="cm-muted cm-small">Not added</span>
                    )}
                  </td>
                  <td>{row.form ? row.form.questions.length : '—'}</td>
                  <td>
                    <Link className="link-button" to={`${base}/${feedbackOwnerPath(row.owner)}`}>
                      <MessageSquare size={13} aria-hidden="true" /> {row.form ? 'Edit feedback' : 'Add feedback'}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="cm-small cm-muted">
          <Info size={13} aria-hidden="true" className="cm-inline-icon" /> A feedback form that is switched on but has no questions is shown as a suggestion before publishing.
        </p>
      </SectionCard>
    </div>
  );
}
