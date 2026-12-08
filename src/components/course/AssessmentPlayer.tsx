import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Clock, RotateCcw, XCircle } from 'lucide-react';
import type { Assessment } from '../../types/course';
import { QUESTION_TYPE_LABEL, WRITTEN_TYPES } from '../../types/course';
import type { Answers, GradeResult } from '../../services/course/grading';
import { gradeAssessment, seededShuffle } from '../../services/course/grading';
import { Button } from '../ui/Button';

export interface AssessmentPlayerProps {
  assessment: Assessment;
  /** Called once when the learner submits (or time runs out). */
  onSubmit?: (result: GradeResult) => void;
  /** Whether this attempt is the learner's last allowed one (for answer reveal). */
  isLastAttempt?: boolean;
  /** Custom result line under the score (e.g. certificate outcome). */
  resultNote?: string;
  onRetry?: () => void;
  retryLabel?: string;
}

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

/** Learner-side assessment runner, shared by the builder preview and the course preview. */
export function AssessmentPlayer({ assessment, onSubmit, isLastAttempt = false, resultNote, onRetry, retryLabel = 'Try again' }: AssessmentPlayerProps) {
  const [seed] = useState(() => Math.floor(Math.random() * 1_000_000) + 1);
  const [answers, setAnswers] = useState<Answers>({});
  const [result, setResult] = useState<GradeResult | null>(null);
  const [remaining, setRemaining] = useState(assessment.timeLimitMinutes * 60);
  const submittedRef = useRef(false);

  const questions = useMemo(() => {
    const ordered = assessment.randomizeQuestions ? seededShuffle(assessment.questions, seed) : assessment.questions;
    return ordered.map((question, index) => ({
      ...question,
      options: assessment.randomizeOptions && question.type !== 'true_false' ? seededShuffle(question.options, seed + index + 1) : question.options,
    }));
  }, [assessment, seed]);

  const submit = () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    const graded = gradeAssessment(assessment, answers);
    setResult(graded);
    onSubmit?.(graded);
  };
  const submitRef = useRef(submit);
  useEffect(() => {
    submitRef.current = submit;
  });

  // Countdown against a fixed deadline; auto-submits when time runs out.
  const [deadline] = useState(() => Date.now() + assessment.timeLimitMinutes * 60_000);
  useEffect(() => {
    if (!assessment.timeLimitMinutes || result) return;
    const timer = window.setInterval(() => {
      const left = Math.max(0, Math.round((deadline - Date.now()) / 1000));
      setRemaining(left);
      if (left === 0) {
        window.clearInterval(timer);
        submitRef.current();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [assessment.timeLimitMinutes, result, deadline]);

  if (assessment.questions.length === 0) {
    return <p className="cm-muted">This assessment has no questions yet.</p>;
  }

  const answered = questions.filter((q) => (answers[q.id] ?? []).length > 0).length;
  const choose = (questionId: string, optionId: string, multiple: boolean) => {
    if (result) return;
    setAnswers((current) => {
      const existing = current[questionId] ?? [];
      const next = multiple ? (existing.includes(optionId) ? existing.filter((id) => id !== optionId) : [...existing, optionId]) : [optionId];
      return { ...current, [questionId]: next };
    });
  };

  const reveal =
    result !== null &&
    (assessment.showCorrectAnswers === 'after_submit' ||
      (assessment.showCorrectAnswers === 'after_pass' && result.passed) ||
      (assessment.showCorrectAnswers === 'after_last_attempt' && (isLastAttempt || result.passed)));
  const showQuestionFeedback = result !== null && assessment.feedback.showQuestionFeedback;

  return (
    <div className="cm-player">
      <header className="cm-player__head">
        <div>
          <h3 className="cm-player__title">{assessment.title}</h3>
          {assessment.instructions ? <p className="cm-player__instructions">{assessment.instructions}</p> : null}
        </div>
        <div className="cm-player__facts">
          <span>{questions.length} questions</span>
          <span>Pass mark {assessment.passingPercent}%</span>
          {assessment.timeLimitMinutes > 0 ? (
            <span className={`cm-player__timer${remaining < 60 && !result ? ' is-urgent' : ''}`} role="timer" aria-live="off">
              <Clock size={14} aria-hidden="true" /> {result ? 'Finished' : formatClock(remaining)}
            </span>
          ) : null}
        </div>
      </header>

      {result ? (
        <div className={`cm-result ${result.passed ? 'is-pass' : 'is-fail'}`} role="status">
          {result.passed ? <CheckCircle2 size={22} aria-hidden="true" /> : <XCircle size={22} aria-hidden="true" />}
          <div>
            <p className="cm-result__score">
              {result.percent}% <span>({result.earned}/{result.total} automatically marked marks)</span>
            </p>
            <p>{result.passed ? assessment.feedback.passMessage : assessment.feedback.failMessage}</p>
            {result.awaitingMarking > 0 ? <p className="cm-small">{result.awaitingMarking} written answer{result.awaitingMarking === 1 ? '' : 's'} will be marked by an administrator.</p> : null}
            {resultNote ? <p className="cm-result__note">{resultNote}</p> : null}
          </div>
          {onRetry ? (
            <Button variant="secondary" className="cm-btn-sm" icon={<RotateCcw size={14} aria-hidden="true" />} onClick={onRetry}>
              {retryLabel}
            </Button>
          ) : null}
        </div>
      ) : null}

      <ol className="cm-player__questions">
        {questions.map((question, index) => {
          const multiple = question.type === 'multiple';
          const chosen = answers[question.id] ?? [];
          const correct = result?.correctByQuestion[question.id];
          return (
            <li key={question.id} className={`cm-player__question${showQuestionFeedback ? (correct ? ' is-correct' : ' is-wrong') : ''}`}>
              <fieldset>
                <legend className="cm-player__q-text">
                  <span className="cm-player__q-index">{index + 1}.</span> {question.text || 'Untitled question'}
                  <span className="cm-player__q-meta">
                    {QUESTION_TYPE_LABEL[question.type]}
                    {multiple ? ' · select all that apply' : ''} · {question.marks} mark{question.marks === 1 ? '' : 's'}
                  </span>
                </legend>
                {WRITTEN_TYPES.includes(question.type) ? (
                  <div className="cm-player__written">
                    <textarea
                      className="text-input cm-textarea"
                      rows={question.type === 'long_answer' ? 6 : 2}
                      aria-label={`Your answer to question ${index + 1}`}
                      value={chosen[0] ?? ''}
                      disabled={result !== null}
                      onChange={(event) => setAnswers((current) => ({ ...current, [question.id]: [event.target.value] }))}
                    />
                    {result ? <p className="cm-small cm-muted">Waiting for an administrator to mark this answer.</p> : null}
                  </div>
                ) : null}
                <div className="cm-player__options" hidden={WRITTEN_TYPES.includes(question.type)}>
                  {question.options.map((option) => {
                    const picked = chosen.includes(option.id);
                    const stateClass = reveal ? (option.correct ? ' is-answer' : picked ? ' is-picked-wrong' : '') : '';
                    return (
                      <label key={option.id} className={`cm-player__option${picked ? ' is-picked' : ''}${stateClass}`}>
                        <input
                          type={multiple ? 'checkbox' : 'radio'}
                          name={`q-${question.id}-${seed}`}
                          checked={picked}
                          disabled={result !== null}
                          onChange={() => choose(question.id, option.id, multiple)}
                        />
                        <span>{option.text || 'Empty option'}</span>
                      </label>
                    );
                  })}
                </div>
                {showQuestionFeedback && question.explanation ? <p className="cm-player__explanation">{question.explanation}</p> : null}
              </fieldset>
            </li>
          );
        })}
      </ol>

      {!result ? (
        <footer className="cm-player__foot">
          <span className="cm-small cm-muted">
            {answered} of {questions.length} answered
          </span>
          <Button onClick={submit}>Submit answers</Button>
        </footer>
      ) : null}
    </div>
  );
}
