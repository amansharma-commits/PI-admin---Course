import { AlertTriangle, CheckCircle2, Sparkles } from 'lucide-react';
import type { Course, ModuleUnlockMode, PreAssessmentMode, FinalAvailability, ChapterNavigation, ModuleCompletionMode } from '../../../types/course';
import { describePath } from '../../../services/course/pathSummary';
import { progressionWarnings } from '../../../services/course/progressionEngine';
import { SectionCard } from '../../../components/course/ui/CourseBadges';
import { Checkbox, RadioCards, Toggle } from '../../../components/course/ui/Fields';
import { PageIntro } from '../../../components/course/StepIntro';
import { useWorkspace } from '../workspaceContext';

const MODULE_ORDER: { id: ModuleUnlockMode; title: string; description: string }[] = [
  { id: 'sequential', title: 'One after another (recommended)', description: 'A module opens when the one before it is finished. If a module has a quiz, it must be passed.' },
  { id: 'free', title: 'Any order', description: 'Every module is open from the start.' },
  { id: 'manual', title: 'Opened by an administrator', description: 'Modules stay closed until an admin opens them.' },
];

const COMPLETION: { id: ModuleCompletionMode; title: string; description: string }[] = [
  { id: 'required_chapters', title: 'Required chapters only', description: 'Optional chapters do not need to be finished.' },
  { id: 'all_chapters', title: 'Every chapter', description: 'Optional chapters must be finished too.' },
];

/** BRD 6.3 / 6.7 - Learning progression settings. */
export function ProgressionSettings() {
  const { course, update } = useWorkspace();
  const p = course.progression;

  const set = (patch: Partial<Course['progression']>) => update((c) => ({ ...c, progression: { ...c.progression, ...patch } }));
  const summary = describePath(course);
  const warnings = progressionWarnings(course);

  return (
    <div className="cm-stack cm-stack--lg">
      <PageIntro
        eyebrow="Course settings · Learning progression"
        title="How learners move through the course"
        text="Choose how modules open and what counts as finished. The unlock rules are set up for you from these choices."
      />

      <div className="cm-split">
        <div className="cm-split__main">
          <SectionCard title="Module order" description="BRD 6.7: sequential progression, free navigation or manual unlock.">
            <div className="cm-stack">
              <RadioCards legend="Module order" legendHidden columns={1} value={p.moduleUnlock} onChange={(moduleUnlock: ModuleUnlockMode) => set({ moduleUnlock })} options={MODULE_ORDER} />
              {p.moduleUnlock === 'manual' ? (
                <div className="cm-subsection cm-module-switches">
                  <p className="field__label">Open now</p>
                  {course.modules.map((module, index) => (
                    <Toggle
                      key={module.id}
                      compact
                      label={`Module ${index + 1}: ${module.title}`}
                      checked={module.settings.adminUnlocked}
                      onChange={(adminUnlocked) => update((c) => ({ ...c, modules: c.modules.map((m) => (m.id === module.id ? { ...m, settings: { ...m.settings, adminUnlocked } } : m)) }))}
                    />
                  ))}
                  {course.modules.length === 0 ? <p className="cm-muted cm-small">Add modules in the builder first.</p> : null}
                </div>
              ) : null}
            </div>
          </SectionCard>

          <SectionCard title="Finishing a module and chapters" description="BRD 6.7 and BR-013: when a module counts as complete, and chapter order.">
            <div className="cm-stack">
              <RadioCards<ModuleCompletionMode>
                legend="What counts as finishing a module"
                legendHidden
                columns={2}
                value={p.moduleCompletion}
                onChange={(moduleCompletion) => set({ moduleCompletion })}
                options={COMPLETION}
              />
              <RadioCards<ChapterNavigation>
                legend="Chapter order"
                columns={2}
                value={p.chapterNavigation}
                onChange={(chapterNavigation) => set({ chapterNavigation })}
                options={[
                  { id: 'sequential', title: 'In order (recommended)', description: 'Each chapter opens after the one before it.' },
                  { id: 'free', title: 'Any order', description: 'Learners can open any chapter in an open module.' },
                ]}
              />
              <p className="cm-small cm-muted">Learners can always go back to chapters they have already finished. Whether a chapter needs its quiz passed is set per chapter in the builder.</p>
            </div>
          </SectionCard>

          <SectionCard title="Starting quiz" description="BRD 6.4 and BR-005: optional, and diagnostic by default.">
            <div className="cm-stack">
              <RadioCards<PreAssessmentMode>
                legend="Starting quiz"
                columns={3}
                value={p.preAssessment}
                onChange={(preAssessment) => set({ preAssessment })}
                options={[
                  { id: 'disabled', title: 'Not used', description: 'No starting quiz.' },
                  { id: 'optional', title: 'Diagnostic (default)', description: 'Information only. Never blocks Module 1.' },
                  { id: 'required', title: 'Must pass to start', description: 'Learners must reach the pass mark first.' },
                ]}
              />
              {p.preAssessment === 'required' ? (
                <Checkbox label="Require the starting quiz pass mark before Module 1" checked={p.preAssessmentMustPass} onChange={(preAssessmentMustPass) => set({ preAssessmentMustPass })} />
              ) : null}
            </div>
          </SectionCard>

          <SectionCard title="Finishing the course" description="BRD 6.7 and 6.8: when the final exam opens and what completes the course.">
            <div className="cm-stack">
              <RadioCards<FinalAvailability>
                legend="When the final exam opens"
                columns={3}
                value={p.finalAvailability}
                onChange={(finalAvailability) => set({ finalAvailability })}
                options={[
                  { id: 'after_required_modules', title: 'After required modules' },
                  { id: 'after_all_modules', title: 'After every module' },
                  { id: 'always', title: 'Any time' },
                ]}
              />
              <Checkbox
                label="Every required module must be finished"
                checked={p.completion.requireAllRequiredModules}
                onChange={(requireAllRequiredModules) => set({ completion: { ...p.completion, requireAllRequiredModules } })}
              />
              <Checkbox
                label="The final exam must be passed (reach a certificate level)"
                checked={p.completion.requireFinalAssessmentPass}
                onChange={(requireFinalAssessmentPass) => set({ completion: { ...p.completion, requireFinalAssessmentPass } })}
              />
            </div>
          </SectionCard>
        </div>

        <aside className="cm-split__side" aria-label="What learners will experience">
          <div className="cm-sticky cm-stack">
            <section className="cm-summary-card">
              <p className="cm-summary-card__title">
                <Sparkles size={16} aria-hidden="true" /> What learners will experience
              </p>
              <ol className="cm-summary-card__list">
                {summary.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ol>
            </section>
            {warnings.length ? (
              <div className="cm-callout cm-callout--warning" role="status">
                <AlertTriangle size={16} aria-hidden="true" />
                <div>
                  <p className="cm-callout__title">Please check</p>
                  <ul>
                    {warnings.map((warning) => (
                      <li key={warning.id}>{warning.message}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <div className="cm-callout cm-callout--success">
                <CheckCircle2 size={16} aria-hidden="true" />
                <p className="cm-small">Nothing to check here.</p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
