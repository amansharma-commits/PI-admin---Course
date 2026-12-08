import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import type { FeedbackForm, FeedbackOwner, FeedbackQuestion, FeedbackQuestionType } from '../../types/course';
import { FEEDBACK_TYPE_LABEL } from '../../types/course';
import { COURSES_ROUTE } from '../../layout/navigation';
import { createFeedbackForm, createFeedbackQuestion, FEEDBACK_POLICY, feedbackFor, withFeedback } from '../../services/course/feedback';
import { moveItem } from '../../components/course/ui/useDragReorder';
import { Button } from '../../components/ui/Button';
import { SelectField } from '../../components/ui/SelectField';
import { TextField } from '../../components/ui/TextField';
import { ListEditor, TextAreaField, Toggle } from '../../components/course/ui/Fields';
import { SectionCard } from '../../components/course/ui/CourseBadges';
import { PageIntro } from '../../components/course/StepIntro';
import { useWorkspace } from './workspaceContext';

/** Owner from the URL: course | module/:moduleId | chapter/:chapterId. */
function useOwner(): { owner: FeedbackOwner; label: string } {
  const params = useParams();
  if (params.moduleId) return { owner: { kind: 'module', moduleId: params.moduleId }, label: 'Module feedback' };
  if (params.chapterId) return { owner: { kind: 'chapter', chapterId: params.chapterId }, label: 'Chapter feedback' };
  return { owner: { kind: 'course' }, label: 'Course feedback' };
}

const TYPE_OPTIONS = (Object.keys(FEEDBACK_TYPE_LABEL) as FeedbackQuestionType[]).map((id) => ({ id, name: FEEDBACK_TYPE_LABEL[id] }));

/** BRD 6.6 - feedback form editor for a course, module or chapter. */
export function FeedbackEditorPage() {
  const { course, update } = useWorkspace();
  const { owner, label } = useOwner();
  const form = feedbackFor(course, owner);
  const base = `${COURSES_ROUTE}/${course.id}`;

  const save = (next: FeedbackForm | null) => update((c) => withFeedback(c, owner, next));
  const setForm = (patch: Partial<FeedbackForm>) => form && save({ ...form, ...patch });
  const setQuestion = (id: string, patch: Partial<FeedbackQuestion>) =>
    form && save({ ...form, questions: form.questions.map((q) => (q.id === id ? { ...q, ...patch } : q)) });

  return (
    <div className="cm-stack cm-stack--lg">
      <Link className="cm-back-link" to={`${base}/builder`}>
        <ArrowLeft size={16} aria-hidden="true" />
        Back to course outline
      </Link>

      <PageIntro
        eyebrow={`Course builder · ${label}`}
        title={label}
        text={<>{FEEDBACK_POLICY}</>}
      />

      {!form ? (
        <SectionCard title="No feedback here yet" description="Feedback is optional. Add a form if you want learners' opinions here.">
          <Button icon={<Plus size={16} aria-hidden="true" />} onClick={() => save(createFeedbackForm(label))}>
            Add feedback
          </Button>
        </SectionCard>
      ) : (
        <div className="cm-split">
          <div className="cm-split__main">
            <SectionCard title="Feedback form" description="Learners see this after the content. They can submit it or skip it.">
              <div className="cm-stack">
                <Toggle label="Show this feedback to learners" description="Off hides the form without deleting its questions." checked={form.enabled} onChange={(enabled) => setForm({ enabled })} />
                <TextField label="Heading" value={form.title} onChange={(title) => setForm({ title })} />
                <TextAreaField label="Introduction for learners" rows={2} value={form.intro} onChange={(intro) => setForm({ intro })} />
              </div>
            </SectionCard>

            <SectionCard title="Questions" description="Use a mix of ratings and short comments. Feedback questions are never marked right or wrong.">
              <ol className="cm-questions" aria-label="Feedback questions">
                {form.questions.map((question, index) => (
                  <li key={question.id} className="cm-question">
                    <div className="cm-question__inner">
                      <div className="cm-question__head">
                        <span className="cm-question__index">Q{index + 1}</span>
                        <span className="cm-question__summary">{question.text || <em className="cm-muted">Untitled question</em>}</span>
                        <button type="button" className="cm-icon-btn cm-icon-btn--sm" aria-label="Move question up" disabled={index === 0} onClick={() => save({ ...form, questions: moveItem(form.questions, index, index - 1) })}>
                          <ArrowUp size={14} aria-hidden="true" />
                        </button>
                        <button type="button" className="cm-icon-btn cm-icon-btn--sm" aria-label="Move question down" disabled={index === form.questions.length - 1} onClick={() => save({ ...form, questions: moveItem(form.questions, index, index + 1) })}>
                          <ArrowDown size={14} aria-hidden="true" />
                        </button>
                        <button type="button" className="cm-icon-btn cm-icon-btn--sm is-danger" aria-label="Delete question" onClick={() => save({ ...form, questions: form.questions.filter((q) => q.id !== question.id) })}>
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                      <div className="cm-question__body">
                        <div className="cm-question__grid">
                          <TextField label="Question" value={question.text} placeholder="e.g. How clear was this chapter?" onChange={(text) => setQuestion(question.id, { text })} />
                          <SelectField
                            label="Answer type"
                            value={question.type}
                            options={TYPE_OPTIONS}
                            onChange={(value) => value && setQuestion(question.id, { type: value as FeedbackQuestionType, options: value === 'single' && question.options.length < 2 ? ['', ''] : question.options })}
                          />
                        </div>
                        {question.type === 'single' ? (
                          <ListEditor label="Choices" items={question.options} onChange={(options) => setQuestion(question.id, { options })} placeholder="e.g. Very clear" addLabel="Add choice" max={8} />
                        ) : null}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
              <Button
                variant="secondary"
                className="cm-btn-sm"
                icon={<Plus size={14} aria-hidden="true" />}
                onClick={() => save({ ...form, questions: [...form.questions, createFeedbackQuestion('rating')] })}
              >
                Add question
              </Button>
            </SectionCard>

            <SectionCard title="Remove feedback" description="Removes this form and all of its questions. Learners can no longer see it.">
              <Button variant="secondary" className="cm-btn-sm" onClick={() => save(null)}>
                Remove this feedback form
              </Button>
            </SectionCard>
          </div>

          <aside className="cm-split__side" aria-label="How learners experience this">
            <div className="cm-sticky cm-stack">
              <div className="cm-summary-card">
                <p className="cm-summary-card__title">How learners experience it</p>
                <ul className="cm-summary-card__list">
                  <li>It appears after the content, under "Share feedback (optional)".</li>
                  <li>They can submit it or skip it. Skipping never blocks them.</li>
                  <li>Their answers never change a score, unlock a module or affect a certificate.</li>
                </ul>
              </div>
              {form.enabled && form.questions.length === 0 ? (
                <div className="cm-callout cm-callout--warning cm-small">Add at least one question, or learners will not see this form.</div>
              ) : null}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
