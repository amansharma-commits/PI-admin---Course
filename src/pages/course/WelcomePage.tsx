import { useState } from 'react';
import { ChevronDown, Clock, ListChecks, Target, Wrench } from 'lucide-react';
import type { Course, CourseIntroduction } from '../../types/course';
import { TextField } from '../../components/ui/TextField';
import { formatDuration } from '../../services/course/courseValidation';
import { ImageUpload, ListEditor, RadioCards } from '../../components/course/ui/Fields';
import { RichTextEditor, RichTextView } from '../../components/course/ui/RichTextEditor';
import { VideoPlayer } from '../../components/course/VideoPlayer';
import { PageIntro } from '../../components/course/StepIntro';
import { useWorkspace } from './workspaceContext';

/** BRD 6.4 FR-019 / BR-002 - the course introduction is always present and must be valid. */
export function WelcomePage() {
  const { course, patch } = useWorkspace();
  const intro = course.introduction;
  const set = (value: Partial<CourseIntroduction>) => patch({ introduction: { ...intro, ...value } });
  const [mediaOpen, setMediaOpen] = useState(intro.media.kind !== 'none');

  return (
    <div className="cm-stack cm-stack--lg">
      <PageIntro
        eyebrow="Course builder · Welcome page"
        title="The first page learners see"
        text="It is shown before the first module. Every course needs a welcome page with a title and a message (BR-002)."
      />

      <div className="cm-cert-editor">
        <section className="cm-card">
          <div className="cm-card__body cm-stack">
            <TextField label="Welcome title" required value={intro.title} error={intro.title.trim() ? undefined : 'Enter a title.'} onChange={(title) => set({ title })} />
            <RichTextEditor label="Welcome message" value={intro.bodyHtml} minHeight={140} onChange={(bodyHtml) => set({ bodyHtml })} placeholder="Welcome learners and tell them how the course works…" />
            <ListEditor label="By the end, learners can…" items={intro.outcomes} onChange={(outcomes) => set({ outcomes })} placeholder="e.g. Plan an inclusive lesson" addLabel="Add" />
            <ListEditor label="Learners will need" items={intro.resources} onChange={(resources) => set({ resources })} placeholder="e.g. A notebook" addLabel="Add" />

            <button type="button" className="cm-disclosure" aria-expanded={mediaOpen} onClick={() => setMediaOpen((open) => !open)}>
              <ChevronDown size={15} aria-hidden="true" />
              Add an image or video
            </button>
            {mediaOpen ? (
              <div className="cm-stack cm-disclosure__body">
                <RadioCards
                  legend="Media type"
                  legendHidden
                  columns={3}
                  value={intro.media.kind}
                  onChange={(kind) => set({ media: { kind, url: '', fileName: '' } })}
                  options={[
                    { id: 'none', title: 'None' },
                    { id: 'image', title: 'Image' },
                    { id: 'video', title: 'Video link' },
                  ]}
                />
                {intro.media.kind === 'image' ? <ImageUpload label="Image" value={intro.media.url} onChange={(url) => set({ media: { ...intro.media, url } })} /> : null}
                {intro.media.kind === 'video' ? (
                  <TextField label="Video link" value={intro.media.url} placeholder="https://www.youtube.com/watch?v=…" hint="YouTube, Vimeo or a direct .mp4 link." onChange={(url) => set({ media: { ...intro.media, url } })} />
                ) : null}
              </div>
            ) : null}
          </div>
        </section>

        <div className="cm-cert-editor__preview">
          <p className="cm-eyebrow">What learners see</p>
          <WelcomePreview course={course} />
        </div>
      </div>
    </div>
  );
}

/** Learner-facing welcome page, also used by the learner preview. */
export function WelcomePreview({ course }: { course: Course }) {
  const intro = course.introduction;
  return (
    <article className="cm-intro-preview">
      {intro.media.kind === 'image' && intro.media.url ? <img src={intro.media.url} alt="" className="cm-intro-preview__media" /> : null}
      {intro.media.kind === 'video' && intro.media.url ? <VideoPlayer url={intro.media.url} title="Welcome video" /> : null}
      <h3 className="cm-intro-preview__title">{intro.title || 'Welcome title'}</h3>
      {intro.bodyHtml ? <RichTextView html={intro.bodyHtml} className="cm-small" /> : <p className="cm-muted cm-small">Your welcome message appears here.</p>}
      <p className="cm-intro-preview__list-title">
        <Clock size={14} aria-hidden="true" /> {intro.durationLabel || formatDuration(course.durationMinutes)} · {course.modules.length} module{course.modules.length === 1 ? '' : 's'}
      </p>
      <PreviewList icon={Target} title="You will learn" items={course.objectives} />
      <PreviewList icon={ListChecks} title="By the end you can" items={intro.outcomes} />
      <PreviewList icon={Wrench} title="You will need" items={intro.resources} />
      <span className="btn btn--primary cm-intro-preview__cta" aria-hidden="true">
        Start course
      </span>
    </article>
  );
}

function PreviewList({ icon: Icon, title, items }: { icon: typeof Clock; title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <div className="cm-intro-preview__list">
      <p className="cm-intro-preview__list-title">
        <Icon size={14} aria-hidden="true" /> {title}
      </p>
      <ul>
        {items.map((item, index) => (
          <li key={`${index}-${item}`}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
