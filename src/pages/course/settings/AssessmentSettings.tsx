import { Link } from 'react-router-dom';
import { ClipboardCheck, Info } from 'lucide-react';
import { COURSES_ROUTE } from '../../../layout/navigation';
import { updateAllQuizzes } from '../../../services/course/courseMutations';
import { regularQuizzes, sharedValue } from '../../../services/course/pathSummary';
import { assessmentLabel, allAssessments } from '../../../services/course/progressionEngine';
import { assessmentMarks } from '../../../services/course/courseValidation';
import { SectionCard } from '../../../components/course/ui/CourseBadges';
import { NumberField } from '../../../components/course/ui/Fields';
import { PageIntro } from '../../../components/course/StepIntro';
import { SelectField } from '../../../components/ui/SelectField';
import { useWorkspace } from '../workspaceContext';

const TRIES_OPTIONS = [
  { id: 'unlimited', name: 'Unlimited tries' },
  { id: '1', name: '1 try' },
  { id: '2', name: '2 tries' },
  { id: '3', name: '3 tries' },
  { id: '5', name: '5 tries' },
];

/** BRD 6.5 / FR-014 - assessment rules: pass marks and attempts. */
export function AssessmentSettings() {
  const { course, update } = useWorkspace();
  const base = `${COURSES_ROUTE}/${course.id}/builder`;
  const quizzes = regularQuizzes(course);
  const passMark = sharedValue(quizzes.map((q) => q.passingPercent));
  const tries = sharedValue(quizzes.map((q) => (q.maxAttempts === null ? 'unlimited' : String(q.maxAttempts))));
  const everything = allAssessments(course);

  return (
    <div className="cm-stack cm-stack--lg">
      <PageIntro
        eyebrow="Course settings · Assessment rules"
        title="Pass marks and tries"
        text="Set these once for every module and chapter quiz. You can still change an individual quiz in the builder."
      />

      <SectionCard title="Defaults for module and chapter quizzes" description="Applied to every quiz of these two kinds at once.">
        <div className="cm-form-grid">
          <NumberField
            label="Pass mark"
            value={passMark}
            min={0}
            max={100}
            suffix="%"
            placeholder="Mixed"
            hint={passMark === null ? 'Quizzes currently use different pass marks. Enter a value to set them all.' : 'Learners need at least this score.'}
            onChange={(value) => {
              if (value === null) return;
              const mark = Math.max(0, Math.min(100, Math.round(value)));
              update((c) => updateAllQuizzes(c, (q) => ({ ...q, passingPercent: mark })));
            }}
          />
          <SelectField
            label="Tries"
            value={tries ?? ''}
            placeholder="Mixed"
            options={TRIES_OPTIONS}
            hint="How many times a learner can attempt a quiz."
            onChange={(value) => {
              if (!value) return;
              const maxAttempts = value === 'unlimited' ? null : Number(value);
              update((c) => updateAllQuizzes(c, (q) => ({ ...q, maxAttempts })));
            }}
          />
        </div>
        {quizzes.length === 0 ? <p className="cm-muted cm-small">There are no module or chapter quizzes yet. Add them in the builder.</p> : null}
      </SectionCard>

      <SectionCard title="Quizzes in this course" description="Every quiz, with its own settings. Select one to edit its questions and rules.">
        <div className="exec-table-scroll cm-table-wrap">
          <table className="cm-table">
            <thead>
              <tr>
                <th scope="col">Quiz</th>
                <th scope="col">Questions</th>
                <th scope="col">Marks</th>
                <th scope="col">Pass mark</th>
                <th scope="col">Tries</th>
                <th scope="col" />
              </tr>
            </thead>
            <tbody>
              {everything.map((assessment) => (
                <tr key={assessment.id}>
                  <td>
                    <strong>{assessmentLabel(course, assessment.id)}</strong>
                  </td>
                  <td>{assessment.questions.length}</td>
                  <td>{assessmentMarks(assessment)}</td>
                  <td>{assessment.passingPercent}%</td>
                  <td>{assessment.maxAttempts === null ? 'Unlimited' : assessment.maxAttempts}</td>
                  <td>
                    <Link className="link-button" to={`${base}/assessments/${assessment.id}`}>
                      <ClipboardCheck size={13} aria-hidden="true" /> Edit quiz
                    </Link>
                  </td>
                </tr>
              ))}
              {everything.length === 0 ? (
                <tr>
                  <td colSpan={6} className="exec-table__empty">
                    No quizzes yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <div className="cm-callout cm-small">
        <Info size={15} aria-hidden="true" />
        <span>
          Written answers (short and long) are read and marked by an admin. They are not scored automatically, so a quiz with written answers shows them as "waiting for marking".
        </span>
      </div>
    </div>
  );
}
