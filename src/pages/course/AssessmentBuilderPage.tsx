import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  Circle,
  Copy,
  Eye,
  GripVertical,
  Info,
  PenSquare,
  Plus,
  Square,
  SquareCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { Assessment, Question, QuestionType, RetakeCondition, ShowAnswersPolicy } from '../../types/course';
import { WRITTEN_TYPES } from '../../types/course';
import type { AssessmentKind } from '../../types/course';
import { QUESTION_TYPE_LABEL } from '../../types/course';
import { COURSES_ROUTE } from '../../layout/navigation';
import { cloneQuestion, convertQuestionType, createQuestion, newId } from '../../services/course/factories';
import { replaceAssessment } from '../../services/course/courseMutations';
import { assessmentMarks, questionProblems } from '../../services/course/courseValidation';
import { assessmentLabel, findAssessment } from '../../services/course/progressionEngine';
import { SelectField } from '../../components/ui/SelectField';
import { TextField } from '../../components/ui/TextField';
import { ActionMenu } from '../../components/course/ui/ActionMenu';
import { ConfirmDialog } from '../../components/course/ui/Modal';
import { NumberField, TextAreaField, Toggle } from '../../components/course/ui/Fields';
import { moveItem, useDragReorder } from '../../components/course/ui/useDragReorder';
import { SectionCard } from '../../components/course/ui/CourseBadges';
import { AssessmentPlayer } from '../../components/course/AssessmentPlayer';
import { useWorkspace } from './workspaceContext';

const KIND_NAME: Record<AssessmentKind, string> = {
  pre: 'Starting quiz',
  chapter: 'Chapter quiz',
  module_post: 'Module quiz',
  final: 'Final exam',
};

const KIND_HINT: Record<AssessmentKind, string> = {
  pre: 'Taken before the course starts, to see what learners already know.',
  chapter: 'A short check at the end of a chapter.',
  module_post: 'Taken at the end of the module. Passing it can open the next module.',
  final: 'Taken at the end of the course. The score decides the course certificate.',
};

const TRIES_OPTIONS = [
  { id: 'unlimited', name: 'Unlimited' },
  { id: '1', name: '1 try' },
  { id: '2', name: '2 tries' },
  { id: '3', name: '3 tries' },
  { id: '5', name: '5 tries' },
];

const SHOW_ANSWER_OPTIONS: { id: ShowAnswersPolicy; name: string }[] = [
  { id: 'after_submit', name: 'After each submission' },
  { id: 'after_pass', name: 'Only after passing' },
  { id: 'after_last_attempt', name: 'After passing or the last attempt' },
  { id: 'never', name: 'Never' },
];

/** Screen 06 - one reusable builder for pre, chapter, module-post and final assessments. */
export function AssessmentBuilderPage() {
  const { assessmentId = '' } = useParams();
  const { course, update } = useWorkspace();
  const assessment = findAssessment(course, assessmentId);
  const base = `${COURSES_ROUTE}/${course.id}`;

  if (!assessment) {
    return (
      <div className="info-page">
        <h1>Assessment not found</h1>
        <p>It may have been removed from the course.</p>
        <Link className="btn btn--primary" to={`${base}/content`}>
          Back to course outline
        </Link>
      </div>
    );
  }

  return (
    <AssessmentBuilder
      key={assessment.id}
      assessment={assessment}
      placeLabel={assessmentLabel(course, assessment.id)}
      backTo={`${base}/builder`}
      certificatesTo={`${base}/settings/certificates`}
      onChange={(next) => update((c) => replaceAssessment(c, next))}
    />
  );
}

export interface AssessmentBuilderProps {
  assessment: Assessment;
  placeLabel: string;
  backTo: string;
  certificatesTo: string;
  onChange: (assessment: Assessment) => void;
}

export function AssessmentBuilder({ assessment, placeLabel, backTo, certificatesTo, onChange }: AssessmentBuilderProps) {
  const [mode, setMode] = useState<'build' | 'preview'>('build');
  const [openId, setOpenId] = useState<string | null>(assessment.questions[0]?.id ?? null);
  const [pendingDelete, setPendingDelete] = useState<Question | null>(null);
  const [previewKey, setPreviewKey] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);

  const set = (patch: Partial<Assessment>) => onChange({ ...assessment, ...patch });
  const setQuestions = (questions: Question[]) => set({ questions });
  const questionDrag = useDragReorder('question', (from, to) => setQuestions(moveItem(assessment.questions, from, to)));

  const totalMarks = assessmentMarks(assessment);
  const passMarks = Math.ceil((totalMarks * assessment.passingPercent) / 100);
  const incomplete = assessment.questions.filter((q) => questionProblems(q).length > 0).length;
  const isFinal = assessment.kind === 'final';
  const isPre = assessment.kind === 'pre';

  const addQuestion = (type: QuestionType) => {
    const question = createQuestion(type);
    setQuestions([...assessment.questions, question]);
    setOpenId(question.id);
  };

  return (
    <div className="cm-builder">
      <div className="cm-builder__bar">
        <Link className="cm-back-link" to={backTo}>
          <ArrowLeft size={16} aria-hidden="true" />
          Back to course outline
        </Link>
        <p className="cm-builder__crumb">{placeLabel}</p>
        <div className="cm-segmented" role="tablist" aria-label="Builder mode">
          <button type="button" role="tab" aria-selected={mode === 'build'} className={mode === 'build' ? 'is-active' : ''} onClick={() => setMode('build')}>
            <PenSquare size={14} aria-hidden="true" /> Build
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'preview'}
            className={mode === 'preview' ? 'is-active' : ''}
            onClick={() => {
              setMode('preview');
              setPreviewKey((k) => k + 1);
            }}
          >
            <Eye size={14} aria-hidden="true" /> Try as learner
          </button>
        </div>
      </div>

      {mode === 'preview' ? (
        <section className="cm-card">
          <div className="cm-card__body">
            <p className="cm-callout cm-small">
              <Info size={15} aria-hidden="true" /> Practice run. Answers here are not recorded. Randomisation and the time limit behave as they will for learners.
            </p>
            <AssessmentPlayer key={previewKey} assessment={assessment} onRetry={() => setPreviewKey((k) => k + 1)} retryLabel="Restart" isLastAttempt />
          </div>
        </section>
      ) : (
        <div className="cm-split">
          <div className="cm-split__main">
            <SectionCard title={KIND_NAME[assessment.kind]} description={KIND_HINT[assessment.kind]}>
              <div className="cm-stack">
                <TextField label="Quiz title" required value={assessment.title} error={assessment.title.trim() ? undefined : 'Enter a title.'} onChange={(title) => set({ title })} />
                <TextAreaField label="Instructions" rows={3} value={assessment.instructions} onChange={(instructions) => set({ instructions })} placeholder="What learners should know before they start." />
              </div>
            </SectionCard>

            <section className="cm-card" aria-labelledby="qbank-title">
              <header className="cm-card__head">
                <div>
                  <h2 className="cm-card__title" id="qbank-title">
                    Questions
                  </h2>
                  <p className="cm-card__description">
                    {assessment.questions.length} question{assessment.questions.length === 1 ? '' : 's'} · {totalMarks} total mark{totalMarks === 1 ? '' : 's'}
                    {incomplete > 0 ? <span className="cm-text-warning"> · {incomplete} incomplete</span> : null}
                  </p>
                </div>
                <div className="cm-row">
                  {assessment.questions.length > 1 ? (
                    <>
                      <button type="button" className="link-button" onClick={() => setOpenId(null)}>
                        Collapse all
                      </button>
                    </>
                  ) : null}
                </div>
              </header>

              <div className="cm-card__body">
                {assessment.questions.length === 0 ? (
                  <div className="cm-tree__empty cm-tree__empty--inline">
                    <p className="cm-empty__title">No questions yet</p>
                    <p>Add multiple choice, multiple select or true/false questions.</p>
                  </div>
                ) : (
                  <ol className="cm-questions">
                    {assessment.questions.map((question, index) => (
                      <li key={question.id} className="cm-question" {...questionDrag.itemProps(index)}>
                        <QuestionEditor
                          question={question}
                          index={index}
                          count={assessment.questions.length}
                          open={openId === question.id}
                          handleProps={questionDrag.handleProps(index)}
                          onToggle={() => setOpenId(openId === question.id ? null : question.id)}
                          onChange={(next) => setQuestions(assessment.questions.map((q) => (q.id === question.id ? next : q)))}
                          onDuplicate={() => {
                            const copy = cloneQuestion(question);
                            const questions = [...assessment.questions];
                            questions.splice(index + 1, 0, copy);
                            setQuestions(questions);
                            setOpenId(copy.id);
                          }}
                          onMove={(to) => setQuestions(moveItem(assessment.questions, index, to))}
                          onDelete={() => setPendingDelete(question)}
                        />
                      </li>
                    ))}
                  </ol>
                )}
                <div className="cm-add-block">
                  <span className="cm-add-block__label">Add question</span>
                  {(Object.keys(QUESTION_TYPE_LABEL) as QuestionType[]).map((type) => (
                    <button key={type} type="button" className="cm-add-block__btn" onClick={() => addQuestion(type)}>
                      <Plus size={14} aria-hidden="true" />
                      {QUESTION_TYPE_LABEL[type]}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </div>

          <aside className="cm-split__side" aria-label="Quiz settings">
            <div className="cm-sticky cm-stack">
              <SectionCard title="Quiz settings">
                <div className="cm-stack">
                  <div className="cm-score-summary">
                    <div>
                      <span className="cm-score-summary__value">{totalMarks}</span>
                      <span className="cm-score-summary__label">Total marks</span>
                    </div>
                    <div>
                      <span className="cm-score-summary__value">{passMarks}</span>
                      <span className="cm-score-summary__label">Marks to pass</span>
                    </div>
                  </div>
                  {isFinal ? (
                    <p className="cm-callout cm-small">
                      <Info size={15} aria-hidden="true" />
                      <span>
                        The final exam's pass mark, retries and certificate levels are set in <Link to={certificatesTo}>Certificates</Link>.
                      </span>
                    </p>
                  ) : (
                    <>
                      <NumberField
                        label="Pass mark"
                        value={assessment.passingPercent}
                        min={0}
                        max={100}
                        suffix="%"
                        hint={isPre ? 'Use 0% if this quiz only checks what learners already know.' : 'Learners need at least this score to pass.'}
                        error={assessment.passingPercent < 0 || assessment.passingPercent > 100 ? 'Enter a value from 0 to 100.' : undefined}
                        onChange={(value) => set({ passingPercent: Math.round(value ?? 0) })}
                      />
                      <SelectField
                        label="Tries"
                        value={assessment.maxAttempts === null ? 'unlimited' : String(assessment.maxAttempts)}
                        options={TRIES_OPTIONS}
                        onChange={(value) => value && set({ maxAttempts: value === 'unlimited' ? null : Number(value) })}
                      />
                    </>
                  )}
                  <NumberField
                    label="Time limit"
                    value={assessment.timeLimitMinutes || null}
                    min={0}
                    suffix="min"
                    placeholder="No limit"
                    hint="Leave empty for no time limit."
                    onChange={(value) => set({ timeLimitMinutes: Math.max(0, value ?? 0) })}
                  />
                </div>
              </SectionCard>

              <section className="cm-card">
                <button type="button" className="cm-disclosure cm-disclosure--card" aria-expanded={moreOpen} onClick={() => setMoreOpen((open) => !open)}>
                  <ChevronDown size={16} aria-hidden="true" />
                  <span>
                    <strong>More options</strong>
                    <span className="cm-muted cm-small"> · shuffling, answers, messages{isFinal ? '' : ', retakes'}</span>
                  </span>
                </button>
                {moreOpen ? (
                  <div className="cm-card__body cm-stack">
                    <Toggle compact label="Shuffle the questions" checked={assessment.randomizeQuestions} onChange={(randomizeQuestions) => set({ randomizeQuestions })} />
                    <Toggle compact label="Shuffle the answer options" checked={assessment.randomizeOptions} onChange={(randomizeOptions) => set({ randomizeOptions })} />
                    <SelectField
                      label="Show the correct answers"
                      value={assessment.showCorrectAnswers}
                      options={SHOW_ANSWER_OPTIONS}
                      onChange={(value) => set({ showCorrectAnswers: (value || 'never') as ShowAnswersPolicy })}
                    />
                    <Toggle
                      compact
                      label="Mark each answer right or wrong"
                      description="Also shows the explanation you wrote for each question."
                      checked={assessment.feedback.showQuestionFeedback}
                      onChange={(showQuestionFeedback) => set({ feedback: { ...assessment.feedback, showQuestionFeedback } })}
                    />
                    <TextAreaField label="Message when passed" rows={2} value={assessment.feedback.passMessage} onChange={(passMessage) => set({ feedback: { ...assessment.feedback, passMessage } })} />
                    <TextAreaField label="Message when not passed" rows={2} value={assessment.feedback.failMessage} onChange={(failMessage) => set({ feedback: { ...assessment.feedback, failMessage } })} />
                    {!isFinal ? (
                      <>
                        <SelectField
                          label="Retake allowed"
                          value={assessment.retake}
                          options={[
                            { id: 'after_fail', name: 'Only after failing' },
                            { id: 'any_time', name: 'Any time, to improve the score' },
                            { id: 'after_delay', name: 'After a waiting time' },
                          ]}
                          onChange={(value) => value && set({ retake: value as RetakeCondition, retryDelayHours: assessment.retryDelayHours || 24 })}
                        />
                        {assessment.retake === 'after_delay' ? (
                          <NumberField
                            label="Waiting time"
                            value={assessment.retryDelayHours}
                            min={1}
                            suffix="hours"
                            onChange={(value) => set({ retryDelayHours: Math.max(1, value ?? 1) })}
                          />
                        ) : null}
                      </>
                    ) : null}
                  </div>
                ) : null}
              </section>
            </div>
          </aside>
        </div>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete question?"
        message="This question and its answer options will be removed."
        confirmLabel="Delete question"
        onConfirm={() => {
          if (pendingDelete) setQuestions(assessment.questions.filter((q) => q.id !== pendingDelete.id));
          setPendingDelete(null);
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}

/* --- Question editor -------------------------------------------------------- */

interface QuestionEditorProps {
  question: Question;
  index: number;
  count: number;
  open: boolean;
  handleProps: ReturnType<ReturnType<typeof useDragReorder>['handleProps']>;
  onToggle: () => void;
  onChange: (question: Question) => void;
  onDuplicate: () => void;
  onMove: (to: number) => void;
  onDelete: () => void;
}

const MAX_OPTIONS = 8;

function QuestionEditor({ question, index, count, open, handleProps, onToggle, onChange, onDuplicate, onMove, onDelete }: QuestionEditorProps) {
  const problems = questionProblems(question);
  const bodyId = `question-${question.id}`;
  const multiple = question.type === 'multiple';
  const fixedOptions = question.type === 'true_false' || question.type === 'yes_no';
  const written = WRITTEN_TYPES.includes(question.type);

  const markCorrect = (optionId: string) => {
    onChange({
      ...question,
      options: question.options.map((option) =>
        multiple ? (option.id === optionId ? { ...option, correct: !option.correct } : option) : { ...option, correct: option.id === optionId },
      ),
    });
  };

  return (
    <div className={`cm-question__inner${problems.length ? ' has-problems' : ''}`}>
      <div className="cm-question__head">
        <button type="button" className="cm-drag-handle" aria-label={`Drag to reorder question ${index + 1}`} {...handleProps}>
          <GripVertical size={15} aria-hidden="true" />
        </button>
        <button type="button" className="cm-question__toggle" aria-expanded={open} aria-controls={bodyId} onClick={onToggle}>
          <span className="cm-question__index">Q{index + 1}</span>
          <span className="cm-question__summary">{question.text || <em className="cm-muted">Untitled question</em>}</span>
          <ChevronDown size={15} aria-hidden="true" className="cm-module__chevron" />
        </button>
        <span className="cm-pill">{QUESTION_TYPE_LABEL[question.type]}</span>
        <span className="cm-small cm-muted cm-nowrap">
          {question.marks} mark{question.marks === 1 ? '' : 's'}
        </span>
        {problems.length ? (
          <span className="cm-question__flag" title={problems.join(' ')}>
            <AlertCircle size={15} aria-hidden="true" />
            <span className="sr-only">Incomplete: {problems.join(' ')}</span>
          </span>
        ) : (
          <span className="cm-question__ok" title="Complete">
            <CheckCircle2 size={15} aria-hidden="true" />
            <span className="sr-only">Complete</span>
          </span>
        )}
        <ActionMenu
          label={`Question ${index + 1} actions`}
          items={[
            { id: 'edit', label: open ? 'Collapse' : 'Edit', icon: PenSquare, onSelect: onToggle },
            { id: 'duplicate', label: 'Duplicate', icon: Copy, onSelect: onDuplicate },
            { id: 'up', label: 'Move up', icon: ArrowUp, disabled: index === 0, onSelect: () => onMove(index - 1) },
            { id: 'down', label: 'Move down', icon: ArrowDown, disabled: index === count - 1, onSelect: () => onMove(index + 1) },
            'divider',
            { id: 'delete', label: 'Delete', icon: Trash2, tone: 'danger', onSelect: onDelete },
          ]}
        />
      </div>

      {open ? (
        <div className="cm-question__body" id={bodyId}>
          <div className="cm-question__grid">
            <TextAreaField label="Question" required rows={2} value={question.text} onChange={(text) => onChange({ ...question, text })} />
            <div className="cm-stack">
              <SelectField
                label="Question type"
                value={question.type}
                options={(Object.keys(QUESTION_TYPE_LABEL) as QuestionType[]).map((type) => ({ id: type, name: QUESTION_TYPE_LABEL[type] }))}
                onChange={(type) => type && onChange(convertQuestionType(question, type as QuestionType))}
              />
              <NumberField label="Marks" value={question.marks} min={1} max={100} onChange={(marks) => onChange({ ...question, marks: Math.max(1, Math.round(marks ?? 1)) })} />
            </div>
          </div>

          {written ? (
            <p className="cm-callout cm-small">
              Learners type their answer. An administrator reads and marks it, so it is not scored automatically. The quiz shows it as "waiting for marking".
            </p>
          ) : (
          <fieldset className="cm-options">
            <legend className="field__label">
              Answer options <span className="cm-muted cm-small">· {multiple ? 'tick every correct answer' : 'select the one correct answer'}</span>
            </legend>
            {question.options.map((option, optionIndex) => (
              <div key={option.id} className={`cm-option${option.correct ? ' is-correct' : ''}`}>
                <button
                  type="button"
                  className="cm-option__mark"
                  role={multiple ? 'checkbox' : 'radio'}
                  aria-checked={option.correct}
                  aria-label={`Mark option ${optionIndex + 1} as correct`}
                  onClick={() => markCorrect(option.id)}
                >
                  {multiple ? (
                    option.correct ? <SquareCheck size={18} aria-hidden="true" /> : <Square size={18} aria-hidden="true" />
                  ) : option.correct ? (
                    <CheckCircle2 size={18} aria-hidden="true" />
                  ) : (
                    <Circle size={18} aria-hidden="true" />
                  )}
                </button>
                <input
                  className="text-input"
                  value={option.text}
                  readOnly={fixedOptions}
                  aria-label={`Option ${optionIndex + 1}`}
                  placeholder={`Option ${optionIndex + 1}`}
                  onChange={(event) =>
                    onChange({ ...question, options: question.options.map((o) => (o.id === option.id ? { ...o, text: event.target.value } : o)) })
                  }
                />
                {option.correct ? <span className="cm-option__tag">Correct</span> : null}
                {!fixedOptions ? (
                  <button
                    type="button"
                    className="cm-icon-btn cm-icon-btn--sm"
                    aria-label={`Remove option ${optionIndex + 1}`}
                    disabled={question.options.length <= 2}
                    onClick={() => onChange({ ...question, options: question.options.filter((o) => o.id !== option.id) })}
                  >
                    <X size={14} aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            ))}
            {!fixedOptions ? (
              <button
                type="button"
                className="link-button"
                disabled={question.options.length >= MAX_OPTIONS}
                onClick={() => onChange({ ...question, options: [...question.options, { id: newId('opt'), text: '', correct: false }] })}
              >
                <Plus size={14} aria-hidden="true" /> Add option
              </button>
            ) : null}
          </fieldset>
          )}

          <TextAreaField
            label="Explanation (optional)"
            rows={2}
            value={question.explanation}
            hint="Shown with per-question feedback after submission."
            onChange={(explanation) => onChange({ ...question, explanation })}
          />

          {problems.length ? (
            <ul className="cm-problems" aria-label="Fix before publishing">
              {problems.map((problem) => (
                <li key={problem}>
                  <AlertCircle size={13} aria-hidden="true" /> {problem}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
