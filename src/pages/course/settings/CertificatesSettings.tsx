import { useId, useMemo, useState } from 'react';
import { AlertCircle, ChevronDown, Info, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import type {
  ModuleCertRule,
  CertificateBand,
  CertificateStyle,
  CertificateTemplate,
  Course,
  FinalCertificateSettings,
  ModuleCertificateSettings,
} from '../../../types/course';
import { defaultTemplate, newId } from '../../../services/course/factories';
import type { AttemptOutcome, FinalCertificateState } from '../../../services/course/certificateRules';
import {
  certificateLevels,
  EMPTY_FINAL_STATE,
  finalAttemptEligibility,
  levelErrors,
  normalizeLevels,
  recordFinalAttempt,
  setLevelStart,
  sortBands,
} from '../../../services/course/certificateRules';
import { formatDate } from '../../../services/course/courseValidation';
import { Button } from '../../../components/ui/Button';
import { SelectField } from '../../../components/ui/SelectField';
import { TextField } from '../../../components/ui/TextField';
import { Checkbox, ImageUpload, NumberField, Toggle } from '../../../components/course/ui/Fields';
import { CertificatePreview } from '../../../components/course/CertificatePreview';
import { PageIntro } from '../../../components/course/StepIntro';
import { useWorkspace } from '../workspaceContext';

const SAMPLE_LEARNER = 'Ananya Sharma';

const STYLES: { id: CertificateStyle; name: string }[] = [
  { id: 'classic', name: 'Classic' },
  { id: 'modern', name: 'Modern' },
  { id: 'minimal', name: 'Minimal' },
];

const LEVEL_COLOURS = ['#1010f5', '#b45309', '#047857', '#7e22ce', '#be123c'];

/** BRD 6.8 - module and course certificate rules. */
export function CertificatesSettings() {
  const { course, update } = useWorkspace();

  const setModule = (patch: Partial<ModuleCertificateSettings>) =>
    update((c) => ({ ...c, certificates: { ...c.certificates, module: { ...c.certificates.module, ...patch } } }));
  const setFinal = (patch: Partial<FinalCertificateSettings>) =>
    update((c) => ({ ...c, certificates: { ...c.certificates, final: { ...c.certificates.final, ...patch } } }));

  return (
    <div className="cm-stack cm-stack--lg">
      <PageIntro
        eyebrow="Course settings · Certificates"
        title="What learners earn"
        text="Each module can give its own certificate, and the final exam score decides the course certificate. Every module needs a certificate rule chosen before you publish."
      />
      <ModuleRulesCard course={course} update={update} />
      <ModuleCertificateCard course={course} settings={course.certificates.module} onChange={setModule} />
      <CourseCertificateCard course={course} settings={course.certificates.final} onChange={setFinal} />
    </div>
  );
}

/** BR-015: a module without a quiz must say explicitly whether it gives a certificate. */
function ModuleRulesCard({ course, update }: { course: Course; update: (recipe: (c: Course) => Course) => void }) {
  const set = (moduleId: string, rule: ModuleCertRule) =>
    update((c) => ({ ...c, modules: c.modules.map((m) => (m.id === moduleId ? { ...m, settings: { ...m.settings, certificateRule: rule } } : m)) }));
  const unset = course.modules.filter((m) => m.settings.certificateRule === 'unset').length;
  return (
    <section className="cm-card" aria-labelledby="module-rules-title">
      <header className="cm-card__head">
        <div>
          <h2 className="cm-card__title" id="module-rules-title">
            Certificate rule for each module
          </h2>
          <p className="cm-card__description">
            {unset > 0 ? `${unset} module${unset === 1 ? ' still needs' : 's still need'} a rule. ` : ''}
            Modules with a quiz can give a certificate when the quiz is passed. Modules without one choose explicitly.
          </p>
        </div>
      </header>
      <div className="cm-card__body">
        {course.modules.length === 0 ? (
          <p className="cm-muted cm-small">Add modules in the builder first.</p>
        ) : (
          <div className="exec-table-scroll cm-table-wrap">
            <table className="cm-table">
              <thead>
                <tr>
                  <th scope="col">Module</th>
                  <th scope="col">Quiz</th>
                  <th scope="col">Certificate rule</th>
                </tr>
              </thead>
              <tbody>
                {course.modules.map((module, index) => {
                  const invalid = module.settings.certificateRule === 'on_pass' && !module.postAssessment;
                  return (
                    <tr key={module.id}>
                      <td>
                        <span className="cm-muted cm-small">Module {index + 1}</span>
                        <br />
                        <strong>{module.title}</strong>
                      </td>
                      <td>{module.postAssessment ? `Yes · pass ${module.postAssessment.passingPercent}%` : <span className="cm-muted">No quiz</span>}</td>
                      <td>
                        <select
                          className={`text-input cm-select-native${module.settings.certificateRule === 'unset' || invalid ? ' is-invalid' : ''}`}
                          aria-label={`Certificate rule for ${module.title}`}
                          value={module.settings.certificateRule}
                          onChange={(event) => set(module.id, event.target.value as ModuleCertRule)}
                        >
                          {module.settings.certificateRule === 'unset' ? <option value="unset">Not chosen yet</option> : null}
                          <option value="none">No certificate</option>
                          <option value="on_completion">Certificate when the module is finished</option>
                          <option value="on_pass" disabled={!module.postAssessment}>
                            Certificate when the quiz is passed{module.postAssessment ? '' : ' (needs a quiz)'}
                          </option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

/* --- Module certificates ---------------------------------------------------- */

function ModuleCertificateCard({
  course,
  settings,
  onChange,
}: {
  course: Course;
  settings: ModuleCertificateSettings;
  onChange: (patch: Partial<ModuleCertificateSettings>) => void;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const firstModule = course.modules[0];

  return (
    <section className="cm-card" aria-labelledby="module-cert-title">
      <header className="cm-card__head">
        <div>
          <h2 className="cm-card__title" id="module-cert-title">
            Module certificates
          </h2>
          <p className="cm-card__description">Given automatically when a learner passes a module.</p>
        </div>
        <Toggle compact label={settings.enabled ? 'On' : 'Off'} checked={settings.enabled} onChange={(enabled) => onChange({ enabled })} />
      </header>
      {settings.enabled ? (
        <div className="cm-card__body cm-cert-editor">
          <div className="cm-stack">
            <TextField label="Certificate title" value={settings.title} onChange={(title) => onChange({ title })} />
            <DesignPicker template={settings.template} onChange={(template) => onChange({ template })} />
            <button type="button" className="cm-disclosure" aria-expanded={moreOpen} onClick={() => setMoreOpen((open) => !open)}>
              <ChevronDown size={15} aria-hidden="true" />
              Customise text and fields
            </button>
            {moreOpen ? (
              <div className="cm-stack cm-disclosure__body">
                <TextField label="Text under the learner's name" value={settings.description} onChange={(description) => onChange({ description })} />
                <fieldset className="cm-fieldset-plain">
                  <legend className="field__label">Show on the certificate</legend>
                  <div className="cm-check-grid">
                    <Checkbox label="Learner name" checked={settings.showLearnerName} onChange={(showLearnerName) => onChange({ showLearnerName })} />
                    <Checkbox label="Module name" checked={settings.showModuleName} onChange={(showModuleName) => onChange({ showModuleName })} />
                    <Checkbox label="Date" checked={settings.showCompletionDate} onChange={(showCompletionDate) => onChange({ showCompletionDate })} />
                    <Checkbox label="Certificate ID" checked={settings.showCertificateId} onChange={(showCertificateId) => onChange({ showCertificateId })} />
                  </div>
                </fieldset>
                {settings.showCertificateId ? (
                  <TextField label="ID starts with" value={settings.idPrefix} maxLength={12} onChange={(idPrefix) => onChange({ idPrefix: idPrefix.toUpperCase().replace(/[^A-Z0-9-]/g, '') })} />
                ) : null}
                <ImageUpload
                  label="Your own certificate design (optional)"
                  aspect="certificate"
                  value={settings.template.backgroundUrl}
                  hint="Upload landscape artwork to use as the background."
                  onChange={(backgroundUrl) => onChange({ template: { ...settings.template, backgroundUrl, backgroundName: backgroundUrl ? 'Uploaded template' : '' } })}
                />
              </div>
            ) : null}
          </div>
          <div className="cm-cert-editor__preview">
            <p className="cm-eyebrow">Preview</p>
            <CertificatePreview
              template={settings.template}
              heading={settings.title}
              description={settings.description}
              courseName={course.name || 'Course name'}
              achievement={settings.showModuleName ? firstModule?.title ?? 'Module name' : undefined}
              learnerName={settings.showLearnerName ? SAMPLE_LEARNER : undefined}
              date={settings.showCompletionDate ? formatDate(new Date().toISOString()) : undefined}
              certificateId={settings.showCertificateId ? `${settings.idPrefix || 'PI'}-2026-7K2QXA` : undefined}
            />
          </div>
        </div>
      ) : (
        <div className="cm-card__body">
          <p className="cm-muted cm-small">No module certificates. Learners still progress through modules.</p>
        </div>
      )}
    </section>
  );
}

function DesignPicker({ template, onChange }: { template: CertificateTemplate; onChange: (template: CertificateTemplate) => void }) {
  const colourId = useId();
  return (
    <div className="cm-design-picker">
      <fieldset className="cm-fieldset-plain">
        <legend className="field__label">Design</legend>
        <div className="cm-design-picker__styles">
          {STYLES.map((style) => (
            <label key={style.id} className={`cm-design-option${template.style === style.id ? ' is-selected' : ''}`}>
              <input type="radio" name={`style-${colourId}`} checked={template.style === style.id} onChange={() => onChange({ ...template, style: style.id })} />
              <span className={`cm-design-option__thumb cm-design-option__thumb--${style.id}`} style={{ ['--cert-accent' as string]: template.accent }} aria-hidden="true" />
              <span>{style.name}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="field">
        <label className="field__label" htmlFor={colourId}>
          Colour
        </label>
        <div className="cm-color">
          <input id={colourId} type="color" value={template.accent} onChange={(event) => onChange({ ...template, accent: event.target.value })} />
        </div>
      </div>
    </div>
  );
}

/* --- Course certificate (final exam) --------------------------------------------- */

function CourseCertificateCard({
  course,
  settings,
  onChange,
}: {
  course: Course;
  settings: FinalCertificateSettings;
  onChange: (patch: Partial<FinalCertificateSettings>) => void;
}) {
  const levels = certificateLevels(settings.bands);
  const errors = useMemo(() => levelErrors(settings.bands), [settings.bands]);
  const firstLevel = levels[0];
  const passMark = firstLevel?.minScore ?? 0;
  const upgradeOn = levels.slice(0, -1).some((level) => level.allowUpgrade) && settings.upgradeAttempts > 0;
  const [previewId, setPreviewId] = useState('');
  const [testOpen, setTestOpen] = useState(false);
  const previewLevel = levels.find((level) => level.id === previewId) ?? levels[levels.length - 1];

  const setBands = (bands: CertificateBand[]) => onChange({ bands: normalizeLevels(bands) });
  const setLevel = (id: string, patch: Partial<CertificateBand>) => setBands(settings.bands.map((band) => (band.id === id ? { ...band, ...patch } : band)));

  const addLevel = () => {
    const top = levels[levels.length - 1];
    const start = top ? Math.min(100, top.minScore + Math.max(1, Math.floor((100 - top.minScore) / 2))) : 60;
    setBands([
      ...settings.bands,
      {
        id: newId('band'),
        name: levels.length === 0 ? 'XYZ Certificate' : 'Higher level',
        minScore: start,
        maxScore: 100,
        outcome: 'certificate',
        description: '',
        template: defaultTemplate('modern', LEVEL_COLOURS[levels.length % LEVEL_COLOURS.length]),
        allowUpgrade: false,
      },
    ]);
  };

  const setUpgrade = (on: boolean, attempts = settings.upgradeAttempts || 1) =>
    onChange({
      upgradeAttempts: on ? attempts : 0,
      bands: settings.bands.map((band) => (band.outcome === 'certificate' ? { ...band, allowUpgrade: on && band.id !== levels[levels.length - 1]?.id } : band)),
    });

  return (
    <section className="cm-card" aria-labelledby="course-cert-title">
      <header className="cm-card__head">
        <div>
          <h2 className="cm-card__title" id="course-cert-title">
            Course certificate
          </h2>
          <p className="cm-card__description">Given after the final exam. A higher score can earn a higher level.</p>
        </div>
        <Toggle compact label={settings.enabled ? 'On' : 'Off'} checked={settings.enabled} onChange={(enabled) => onChange({ enabled })} />
      </header>

      {!settings.enabled ? (
        <div className="cm-card__body">
          <p className="cm-muted cm-small">No course certificate. Learners finish the course without one.</p>
        </div>
      ) : (
        <div className="cm-card__body cm-stack cm-stack--lg">
          {!course.finalAssessment ? (
            <p className="cm-callout cm-callout--warning cm-small">
              <AlertCircle size={15} aria-hidden="true" /> This course has no final exam yet, so no course certificate can be given. Add one in Content.
            </p>
          ) : null}

          <ScoreLine bands={sortBands(settings.bands)} />

          <div>
            <p className="field__label">Certificate levels</p>
            <ol className="cm-levels">
              {passMark > 0 ? (
                <li className="cm-level cm-level--fail">
                  <span className="cm-level__range">0 – {passMark - 1}%</span>
                  <span className="cm-level__name">Not passed</span>
                  <span className="cm-small cm-muted">The learner can try again.</span>
                </li>
              ) : null}
              {levels.map((level, index) => {
                const next = levels[index + 1];
                const end = next ? next.minScore - 1 : 100;
                return (
                  <li key={level.id} className={`cm-level${errors[level.id] ? ' has-error' : ''}`}>
                    <span className="cm-level__swatch" style={{ background: level.template.accent }} aria-hidden="true" />
                    <div className="cm-level__fields">
                      <TextField label="Level name" value={level.name} onChange={(name) => setLevel(level.id, { name })} />
                      <NumberField
                        label={index === 0 ? 'Pass mark (starts at)' : 'Starts at'}
                        value={level.minScore}
                        min={0}
                        max={100}
                        suffix="%"
                        onChange={(value) => value !== null && setBands(setLevelStart(settings.bands, level.id, value))}
                      />
                      <div className="field">
                        <span className="field__label">Ends at</span>
                        <span className="cm-level__end">{end >= level.minScore ? `${end}%` : '—'}</span>
                      </div>
                      <div className="cm-color cm-color--sm cm-level__design">
                        <input type="color" aria-label={`${level.name} colour`} value={level.template.accent} onChange={(event) => setLevel(level.id, { template: { ...level.template, accent: event.target.value } })} />
                        <select
                          className="text-input cm-select-native"
                          aria-label={`${level.name} design`}
                          value={level.template.style}
                          onChange={(event) => setLevel(level.id, { template: { ...level.template, style: event.target.value as CertificateStyle } })}
                        >
                          {STYLES.map((style) => (
                            <option key={style.id} value={style.id}>
                              {style.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="cm-icon-btn is-danger"
                      aria-label={`Remove ${level.name}`}
                      disabled={levels.length <= 1}
                      onClick={() => setBands(settings.bands.filter((band) => band.id !== level.id))}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                    {errors[level.id] ? (
                      <p className="field__error cm-level__error">
                        <AlertCircle size={14} aria-hidden="true" /> {errors[level.id]}
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ol>
            <Button variant="secondary" className="cm-btn-sm" icon={<Plus size={14} aria-hidden="true" />} onClick={addLevel} disabled={(levels[levels.length - 1]?.minScore ?? 0) >= 99}>
              Add a higher level
            </Button>
          </div>

          <div className="cm-subsection">
            <p className="field__label">Retakes</p>
            <div className="cm-form-grid">
              <SelectField
                label="If a learner does not pass"
                value={settings.maxFailRetakes === null ? 'unlimited' : String(settings.maxFailRetakes)}
                options={[
                  { id: 'unlimited', name: 'They can retry as often as needed' },
                  { id: '1', name: 'They get 1 more try' },
                  { id: '2', name: 'They get 2 more tries' },
                  { id: '3', name: 'They get 3 more tries' },
                  { id: '0', name: 'No retry' },
                ]}
                onChange={(value) => value && onChange({ maxFailRetakes: value === 'unlimited' ? null : Number(value) })}
              />
              {levels.length > 1 ? (
                <div className="cm-stack cm-stack--sm">
                  <Toggle
                    compact
                    label="Let learners retry to reach a higher level"
                    description="Their current certificate is always kept."
                    checked={upgradeOn}
                    onChange={(on) => setUpgrade(on)}
                  />
                  {upgradeOn ? (
                    <SelectField
                      label="Number of extra tries"
                      labelHidden
                      value={String(settings.upgradeAttempts)}
                      options={[
                        { id: '1', name: '1 extra try' },
                        { id: '2', name: '2 extra tries' },
                        { id: '3', name: '3 extra tries' },
                      ]}
                      onChange={(value) => value && setUpgrade(true, Number(value))}
                    />
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>

          <div className="cm-cert-editor">
            <div className="cm-stack">
              <div className="cm-policy">
                <p className="cm-eyebrow">What learners will experience</p>
                <ul>
                  {passMark > 0 ? (
                    <li>
                      Below <strong>{passMark}%</strong>: not passed.{' '}
                      {settings.maxFailRetakes === null ? 'They can try again.' : settings.maxFailRetakes === 0 ? 'No retry.' : `${settings.maxFailRetakes} more ${settings.maxFailRetakes === 1 ? 'try' : 'tries'}.`}
                    </li>
                  ) : null}
                  {levels.map((level, index) => {
                    const next = levels[index + 1];
                    return (
                      <li key={level.id}>
                        <strong>
                          {level.minScore}–{next ? next.minScore - 1 : 100}%
                        </strong>
                        : {level.name}.{level.allowUpgrade && upgradeOn && next ? ` ${settings.upgradeAttempts} extra ${settings.upgradeAttempts === 1 ? 'try' : 'tries'} to reach a higher level.` : ''}
                      </li>
                    );
                  })}
                </ul>
              </div>
              <div className="cm-callout cm-small">
                <ShieldCheck size={16} aria-hidden="true" />
                <span>A certificate is never taken away, and the same level is never given twice.</span>
              </div>
              <button type="button" className="cm-disclosure" aria-expanded={testOpen} onClick={() => setTestOpen((open) => !open)}>
                <ChevronDown size={15} aria-hidden="true" />
                Test with example scores
              </button>
              {testOpen ? <OutcomeSimulator settings={settings} /> : null}
            </div>
            <div className="cm-cert-editor__preview">
              <div className="cm-row cm-row--between">
                <p className="cm-eyebrow">Preview</p>
                {levels.length > 1 ? (
                  <SelectField
                    label="Preview level"
                    labelHidden
                    className="cm-filter"
                    value={previewLevel?.id ?? ''}
                    options={levels.map((level) => ({ id: level.id, name: level.name }))}
                    onChange={(id) => id && setPreviewId(id)}
                  />
                ) : null}
              </div>
              {previewLevel ? (
                <CertificatePreview
                  template={previewLevel.template}
                  heading={previewLevel.name}
                  description="has successfully completed the course"
                  courseName={course.name || 'Course name'}
                  learnerName={SAMPLE_LEARNER}
                  date={formatDate(new Date().toISOString())}
                  certificateId={`${settings.idPrefix || 'PI'}-2026-Q8M4ZT`}
                />
              ) : (
                <p className="cm-muted">Add a level to preview it.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function ScoreLine({ bands }: { bands: CertificateBand[] }) {
  return (
    <div className="cm-scorebar" aria-hidden="true">
      <div className="cm-scorebar__track">
        {bands.map((band) => {
          const width = Math.max(0, Math.min(100, band.maxScore) - Math.max(0, band.minScore) + 1);
          return (
            <span
              key={band.id}
              className={`cm-scorebar__seg${band.outcome === 'fail' ? ' is-fail' : ''}`}
              style={{ left: `${Math.max(0, band.minScore)}%`, width: `${width}%`, background: band.outcome === 'fail' ? undefined : band.template.accent }}
              title={`${band.name}: ${band.minScore}–${band.maxScore}%`}
            >
              <span className="cm-scorebar__label">{band.outcome === 'fail' ? 'Not passed' : band.name}</span>
            </span>
          );
        })}
      </div>
      <div className="cm-scorebar__ticks">
        {[0, 25, 50, 75, 100].map((tick) => (
          <span key={tick} style={{ left: `${tick}%` }}>
            {tick}%
          </span>
        ))}
      </div>
    </div>
  );
}

const OUTCOME_TONE: Record<AttemptOutcome['kind'], string> = {
  failed: 'is-fail',
  issued: 'is-pass',
  upgraded: 'is-pass',
  kept: 'is-neutral',
  duplicate_prevented: 'is-neutral',
};

/** Lets the admin try a sequence of exam scores for one learner. */
function OutcomeSimulator({ settings }: { settings: FinalCertificateSettings }) {
  const [state, setState] = useState<FinalCertificateState>(EMPTY_FINAL_STATE);
  const [log, setLog] = useState<{ score: number; outcome: AttemptOutcome }[]>([]);
  const [score, setScore] = useState<number | null>(68);
  const eligibility = finalAttemptEligibility(settings, state);
  const earned = settings.bands.find((b) => b.id === state.earnedBandId);

  const attempt = () => {
    if (score === null) return;
    const result = recordFinalAttempt(settings, state, Math.max(0, Math.min(100, score)));
    setState(result.state);
    setLog((current) => [...current, { score, outcome: result.outcome }]);
  };

  return (
    <div className="cm-sim">
      <div className="cm-sim__controls">
        <NumberField label="Exam score" value={score} min={0} max={100} step={0.5} suffix="%" onChange={setScore} />
        <Button onClick={attempt} disabled={!eligibility.allowed || score === null}>
          Try {state.attempts.length + 1}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            setState(EMPTY_FINAL_STATE);
            setLog([]);
          }}
        >
          Start over
        </Button>
      </div>
      <p className={`cm-sim__status${eligibility.allowed ? '' : ' is-closed'}`}>
        <Info size={14} aria-hidden="true" /> {eligibility.reason}
      </p>
      {log.length ? (
        <ol className="cm-sim__log">
          {log.map((entry, index) => (
            <li key={index} className={OUTCOME_TONE[entry.outcome.kind]}>
              <span className="cm-sim__attempt">#{index + 1}</span>
              <span className="cm-sim__score">{entry.score}%</span>
              <span>{entry.outcome.message}</span>
            </li>
          ))}
        </ol>
      ) : null}
      <p className="cm-small">
        Now holding: <strong>{earned ? earned.name : 'no certificate'}</strong>
      </p>
    </div>
  );
}
