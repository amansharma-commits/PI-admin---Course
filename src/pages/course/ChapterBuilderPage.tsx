import { useState } from 'react';
import { feedbackOwnerPath } from '../../services/course/courseValidation';
import { Link, useParams } from 'react-router-dom';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ClipboardCheck,
  Copy,
  Eye,
  FileText,
  FileType2,
  GripVertical,
  Image as ImageIcon,
  PenSquare,
  PlayCircle,
  Plus,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import type { Chapter, ContentBlock, ContentBlockType, ContentPage, VideoSource } from '../../types/course';
import { COURSES_ROUTE } from '../../layout/navigation';
import { clonePage, createAssessment, createBlock, createPage } from '../../services/course/factories';
import { locateChapter, updateChapter } from '../../services/course/courseMutations';
import { formatBytes } from '../../services/course/media';
import { forgetSessionFile, registerSessionFile } from '../../services/course/sessionFiles';
import { Button } from '../../components/ui/Button';
import { TextField } from '../../components/ui/TextField';
import { ActionMenu } from '../../components/course/ui/ActionMenu';
import { ConfirmDialog } from '../../components/course/ui/Modal';
import { Checkbox, ImageUpload, NumberField, RadioCards, TextAreaField, Toggle } from '../../components/course/ui/Fields';
import { RichTextEditor } from '../../components/course/ui/RichTextEditor';
import { moveItem, useDragReorder } from '../../components/course/ui/useDragReorder';
import { BlockRenderer, PageRenderer } from '../../components/course/PageRenderer';
import { useWorkspace } from './workspaceContext';

const BLOCK_TYPES: { type: ContentBlockType; label: string; icon: LucideIcon; preset?: Partial<ContentBlock> }[] = [
  { type: 'rich_text', label: 'Text', icon: Type },
  { type: 'image', label: 'Image', icon: ImageIcon },
  { type: 'video', label: 'Video', icon: PlayCircle },
  { type: 'file', label: 'PDF', icon: FileType2, preset: { fileKind: 'pdf' } as Partial<ContentBlock> },
  { type: 'file', label: 'Document', icon: FileText, preset: { fileKind: 'document' } as Partial<ContentBlock> },
];

/** Screen 05 - chapter content builder (pages and content blocks). */
export function ChapterBuilderPage() {
  const { chapterId = '' } = useParams();
  const { course, update } = useWorkspace();
  const location = locateChapter(course, chapterId);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [pendingDelete, setPendingDelete] = useState<ContentPage | null>(null);

  const pageDrag = useDragReorder('page', (from, to) =>
    location && update((c) => updateChapter(c, location.module.id, chapterId, (ch) => ({ ...ch, pages: moveItem(ch.pages, from, to) }))),
  );

  const base = `${COURSES_ROUTE}/${course.id}`;

  if (!location) {
    return (
      <div className="info-page">
        <h1>Chapter not found</h1>
        <p>It may have been deleted, or this draft was discarded.</p>
        <Link className="btn btn--primary" to={`${base}/content`}>
          Back to course outline
        </Link>
      </div>
    );
  }

  const { module, moduleIndex, chapter, chapterIndex } = location;
  const change = (recipe: (chapter: Chapter) => Chapter) => update((c) => updateChapter(c, module.id, chapter.id, recipe));
  const selected = chapter.pages.find((page) => page.id === selectedId) ?? chapter.pages[0] ?? null;
  const selectedIndex = selected ? chapter.pages.indexOf(selected) : -1;

  const changePage = (pageId: string, recipe: (page: ContentPage) => ContentPage) =>
    change((ch) => ({ ...ch, pages: ch.pages.map((p) => (p.id === pageId ? recipe(p) : p)) }));

  const addPage = (kind: ContentPage['kind']) => {
    const page = createPage(kind);
    change((ch) => ({ ...ch, pages: [...ch.pages, page] }));
    setSelectedId(page.id);
    setMode('edit');
  };

  const deletePage = (page: ContentPage) => {
    page.blocks.forEach((block) => forgetSessionFile(block.id));
    change((ch) => ({ ...ch, pages: ch.pages.filter((p) => p.id !== page.id) }));
    if (selected?.id === page.id) setSelectedId(null);
    setPendingDelete(null);
  };

  return (
    <div className="cm-builder">
      <div className="cm-builder__bar">
        <Link className="cm-back-link" to={`${base}/builder`}>
          <ArrowLeft size={16} aria-hidden="true" />
          Back to course outline
        </Link>
        <p className="cm-builder__crumb">
          Module {moduleIndex + 1}: {module.title} <span aria-hidden="true">/</span> Chapter {chapterIndex + 1}
        </p>
      </div>

      <section className="cm-card">
        <div className="cm-card__body cm-chapter-meta">
          <TextField label="Chapter title" required value={chapter.title} error={chapter.title.trim() ? undefined : 'Enter a chapter title.'} onChange={(title) => change((ch) => ({ ...ch, title }))} />
          <TextAreaField label="Summary" rows={1} value={chapter.summary} placeholder="One line about what this chapter covers" onChange={(summary) => change((ch) => ({ ...ch, summary }))} />
          <NumberField
            label="Estimated time"
            value={chapter.settings.estimatedMinutes}
            min={1}
            suffix="min"
            onChange={(value) => change((ch) => ({ ...ch, settings: { ...ch.settings, estimatedMinutes: Math.max(1, value ?? 1) } }))}
          />
          <div className="cm-chapter-meta__toggle">
            <Checkbox
              label="Required chapter"
              description="Counts toward finishing the module"
              checked={chapter.settings.required}
              onChange={(required) => change((ch) => ({ ...ch, settings: { ...ch.settings, required } }))}
            />
            {chapter.assessment ? (
              <Checkbox
                label="Quiz must be passed"
                description="The chapter counts as finished only after its quiz is passed"
                checked={chapter.settings.quizMustPass}
                onChange={(quizMustPass) => change((ch) => ({ ...ch, settings: { ...ch.settings, quizMustPass } }))}
              />
            ) : null}
          </div>
        </div>
      </section>

      <div className="cm-builder__grid">
        {/* Page list */}
        <aside className="cm-card cm-page-list" aria-label="Learning pages">
          <header className="cm-page-list__head">
            <h2 className="cm-card__title">Pages</h2>
            <span className="cm-small cm-muted">{chapter.pages.length}</span>
          </header>
          {chapter.pages.length === 0 ? <p className="cm-page-list__empty">No pages yet. Add a content or video page.</p> : null}
          <ol className="cm-page-list__items">
            {chapter.pages.map((page, index) => (
              <li key={page.id} {...pageDrag.itemProps(index)} className={`cm-page-item${page.id === selected?.id ? ' is-selected' : ''}`}>
                <button type="button" className="cm-drag-handle" aria-label={`Drag to reorder ${page.title}`} {...pageDrag.handleProps(index)}>
                  <GripVertical size={14} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="cm-page-item__select"
                  aria-current={page.id === selected?.id ? 'true' : undefined}
                  onClick={() => setSelectedId(page.id)}
                >
                  {page.kind === 'video' ? <PlayCircle size={15} aria-hidden="true" /> : <FileText size={15} aria-hidden="true" />}
                  <span className="cm-page-item__text">
                    <span className="cm-page-item__title">{page.title || 'Untitled page'}</span>
                    <span className="cm-page-item__meta">
                      {index + 1}. {page.kind === 'video' ? 'Video' : 'Content'} · {page.blocks.length} block{page.blocks.length === 1 ? '' : 's'}
                    </span>
                  </span>
                </button>
                <ActionMenu
                  label={`${page.title} actions`}
                  items={[
                    {
                      id: 'preview',
                      label: 'Preview',
                      icon: Eye,
                      onSelect: () => {
                        setSelectedId(page.id);
                        setMode('preview');
                      },
                    },
                    {
                      id: 'duplicate',
                      label: 'Duplicate',
                      icon: Copy,
                      onSelect: () =>
                        change((ch) => {
                          const pages = [...ch.pages];
                          pages.splice(index + 1, 0, { ...clonePage(page), title: `${page.title} (copy)` });
                          return { ...ch, pages };
                        }),
                    },
                    { id: 'up', label: 'Move up', icon: ArrowUp, disabled: index === 0, onSelect: () => change((ch) => ({ ...ch, pages: moveItem(ch.pages, index, index - 1) })) },
                    { id: 'down', label: 'Move down', icon: ArrowDown, disabled: index === chapter.pages.length - 1, onSelect: () => change((ch) => ({ ...ch, pages: moveItem(ch.pages, index, index + 1) })) },
                    'divider',
                    { id: 'delete', label: 'Delete page', icon: Trash2, tone: 'danger', onSelect: () => setPendingDelete(page) },
                  ]}
                />
              </li>
            ))}
          </ol>
          <div className="cm-page-list__add">
            <Button variant="secondary" className="cm-btn-sm" icon={<Plus size={14} aria-hidden="true" />} onClick={() => addPage('content')}>
              Content page
            </Button>
            <Button variant="secondary" className="cm-btn-sm" icon={<Plus size={14} aria-hidden="true" />} onClick={() => addPage('video')}>
              Video page
            </Button>
          </div>

          <div className="cm-page-list__assessment">
            <p className="cm-eyebrow">Chapter quiz</p>
            {chapter.assessment ? (
              <>
                <p className="cm-small">
                  <ClipboardCheck size={14} aria-hidden="true" className="cm-inline-icon" /> {chapter.assessment.title} ·{' '}
                  {chapter.assessment.questions.length} question{chapter.assessment.questions.length === 1 ? '' : 's'}
                </p>
                <div className="cm-row">
                  <Link className="btn btn--secondary cm-btn-sm" to={`${base}/assessments/${chapter.assessment.id}`}>
                    <PenSquare size={14} aria-hidden="true" />
                    <span>Edit</span>
                  </Link>
                  <button type="button" className="link-button link-button--muted" onClick={() => update((c) => updateChapter(c, module.id, chapter.id, (ch) => ({ ...ch, assessment: null, settings: { ...ch.settings, quizMustPass: false } })))}>
                    Remove
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="cm-small cm-muted">Optional. A short check at the end of the chapter.</p>
                <Button variant="secondary" className="cm-btn-sm" icon={<Plus size={14} aria-hidden="true" />} onClick={() => change((ch) => ({ ...ch, assessment: createAssessment('chapter', `${ch.title} check`) }))}>
                  Add assessment
                </Button>
              </>
            )}
          </div>
        </aside>

        {/* Page editor */}
        <section className="cm-card cm-page-editor" aria-label="Page editor">
          {selected ? (
            <>
              <header className="cm-page-editor__head">
                <div className="cm-segmented" role="tablist" aria-label="Editor mode">
                  <button type="button" role="tab" aria-selected={mode === 'edit'} className={mode === 'edit' ? 'is-active' : ''} onClick={() => setMode('edit')}>
                    <PenSquare size={14} aria-hidden="true" /> Edit
                  </button>
                  <button type="button" role="tab" aria-selected={mode === 'preview'} className={mode === 'preview' ? 'is-active' : ''} onClick={() => setMode('preview')}>
                    <Eye size={14} aria-hidden="true" /> Preview
                  </button>
                </div>
                <span className="cm-small cm-muted">
                  Page {selectedIndex + 1} of {chapter.pages.length}
                </span>
              </header>

              {mode === 'preview' ? (
                <div className="cm-page-editor__preview">
                  <PageRenderer page={selected} />
                </div>
              ) : (
                <div className="cm-page-editor__body">
                  <div className="cm-form-grid">
                    <TextField label="Page title" required value={selected.title} onChange={(title) => changePage(selected.id, (p) => ({ ...p, title }))} />
                    <RadioCards
                      legend="Page type"
                      columns={2}
                      value={selected.kind}
                      onChange={(kind) => changePage(selected.id, (p) => ({ ...p, kind }))}
                      options={[
                        { id: 'content', title: 'Content page' },
                        { id: 'video', title: 'Video page' },
                      ]}
                    />
                  </div>

                  <ol className="cm-blocks" aria-label="Content blocks">
                    {selected.blocks.map((block, blockIndex) => (
                      <li key={block.id} className="cm-block">
                        <header className="cm-block__head">
                          <span className="cm-block__type">{blockLabel(block)}</span>
                          <div className="cm-block__actions">
                            <button
                              type="button"
                              className="cm-icon-btn cm-icon-btn--sm"
                              aria-label="Move block up"
                              disabled={blockIndex === 0}
                              onClick={() => changePage(selected.id, (p) => ({ ...p, blocks: moveItem(p.blocks, blockIndex, blockIndex - 1) }))}
                            >
                              <ArrowUp size={14} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="cm-icon-btn cm-icon-btn--sm"
                              aria-label="Move block down"
                              disabled={blockIndex === selected.blocks.length - 1}
                              onClick={() => changePage(selected.id, (p) => ({ ...p, blocks: moveItem(p.blocks, blockIndex, blockIndex + 1) }))}
                            >
                              <ArrowDown size={14} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="cm-icon-btn cm-icon-btn--sm is-danger"
                              aria-label="Delete block"
                              onClick={() => {
                                forgetSessionFile(block.id);
                                changePage(selected.id, (p) => ({ ...p, blocks: p.blocks.filter((b) => b.id !== block.id) }));
                              }}
                            >
                              <Trash2 size={14} aria-hidden="true" />
                            </button>
                          </div>
                        </header>
                        <BlockEditor
                          block={block}
                          onChange={(next) => changePage(selected.id, (p) => ({ ...p, blocks: p.blocks.map((b) => (b.id === block.id ? next : b)) }))}
                        />
                      </li>
                    ))}
                  </ol>

                  <div className="cm-add-block">
                    <span className="cm-add-block__label">Add block</span>
                    {BLOCK_TYPES.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        className="cm-add-block__btn"
                        onClick={() =>
                          changePage(selected.id, (p) => ({
                            ...p,
                            blocks: [...p.blocks, { ...createBlock(item.type), ...(item.preset ?? {}) } as ContentBlock],
                          }))
                        }
                      >
                        <item.icon size={15} aria-hidden="true" />
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="cm-tree__empty">
              <FileText size={24} aria-hidden="true" />
              <p className="cm-empty__title">This chapter has no pages</p>
              <p>Chapters can hold any number of content and video pages.</p>
              <div className="cm-row">
                <Button icon={<Plus size={16} aria-hidden="true" />} onClick={() => addPage('content')}>
                  Add content page
                </Button>
                <Button variant="secondary" icon={<Plus size={16} aria-hidden="true" />} onClick={() => addPage('video')}>
                  Add video page
                </Button>
              </div>
            </div>
          )}
        </section>
      </div>

      <section className="cm-card" aria-label="Chapter feedback">
        <div className="cm-card__body cm-row cm-row--between">
          <p className="cm-small">
            <strong>Chapter feedback (optional)</strong> · {chapter.feedback ? (chapter.feedback.enabled ? `On · ${chapter.feedback.questions.length} question${chapter.feedback.questions.length === 1 ? '' : 's'}` : 'Off') : 'Not added'}. Learners can skip it. It never changes the quiz, progress or certificates.
          </p>
          <Link className="btn btn--secondary cm-btn-sm" to={`${base}/${feedbackOwnerPath({ kind: 'chapter', chapterId: chapter.id })}`}>
            {chapter.feedback ? 'Edit feedback' : 'Add feedback'}
          </Link>
        </div>
      </section>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete page?"
        message={<><strong>{pendingDelete?.title}</strong> and its content blocks will be removed from this chapter.</>}
        confirmLabel="Delete page"
        onConfirm={() => pendingDelete && deletePage(pendingDelete)}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}

function blockLabel(block: ContentBlock): string {
  switch (block.type) {
    case 'rich_text':
      return 'Text';
    case 'image':
      return 'Image';
    case 'video':
      return block.source === 'upload' ? 'Video · uploaded file' : block.source === 'url' ? 'Video · external URL' : 'Video · embed';
    case 'file':
      return block.fileKind === 'pdf' ? 'PDF resource' : 'Downloadable document';
  }
}

/* --- Block editors --------------------------------------------------------- */

function BlockEditor({ block, onChange }: { block: ContentBlock; onChange: (block: ContentBlock) => void }) {
  switch (block.type) {
    case 'rich_text':
      return <RichTextEditor label="Text" labelHidden value={block.html} onChange={(html) => onChange({ ...block, html })} />;
    case 'image':
      return (
        <div className="cm-form-grid">
          <ImageUpload label="Image" value={block.url} onChange={(url) => onChange({ ...block, url })} />
          <div className="cm-stack">
            <TextField
              label="Alternative text"
              value={block.alt}
              hint="Describe the image for learners using screen readers."
              onChange={(alt) => onChange({ ...block, alt })}
            />
            <TextField label="Caption" value={block.caption} onChange={(caption) => onChange({ ...block, caption })} />
          </div>
        </div>
      );
    case 'video':
      return <VideoBlockEditor block={block} onChange={onChange} />;
    case 'file':
      return <FileBlockEditor block={block} onChange={onChange} />;
  }
}

type VideoBlock = Extract<ContentBlock, { type: 'video' }>;
type FileBlock = Extract<ContentBlock, { type: 'file' }>;

function VideoBlockEditor({ block, onChange }: { block: VideoBlock; onChange: (block: ContentBlock) => void }) {
  return (
    <div className="cm-stack">
      <RadioCards<VideoSource>
        legend="Video source"
        columns={3}
        value={block.source}
        onChange={(source) => onChange({ ...block, source, url: '', fileName: '' })}
        options={[
          { id: 'embed', title: 'Embed', description: 'YouTube or Vimeo link' },
          { id: 'url', title: 'External URL', description: 'Direct .mp4 / .webm link' },
          { id: 'upload', title: 'Upload file', description: 'MP4 or WebM from your computer' },
        ]}
      />
      {block.source === 'upload' ? (
        <div className="field">
          <span className="field__label">Video file</span>
          <label className="cm-file-pick">
            <Upload size={16} aria-hidden="true" />
            <span>{block.fileName || 'Choose a video file'}</span>
            <input
              type="file"
              accept="video/*"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                registerSessionFile(block.id, file);
                onChange({ ...block, fileName: `${file.name} (${formatBytes(file.size)})`, url: '' });
              }}
            />
          </label>
          <p className="field__hint">In this prototype uploads play for the current session; production stores them on the media server.</p>
        </div>
      ) : (
        <TextField
          label={block.source === 'embed' ? 'Embed link' : 'Video URL'}
          value={block.url}
          placeholder={block.source === 'embed' ? 'https://www.youtube.com/watch?v=…' : 'https://cdn.example.org/lesson.mp4'}
          onChange={(url) => onChange({ ...block, url })}
        />
      )}
      <TextField label="Caption" value={block.caption} onChange={(caption) => onChange({ ...block, caption })} />
      {block.url || block.fileName ? (
        <div className="cm-block__preview">
          <BlockRenderer block={block} />
        </div>
      ) : null}
    </div>
  );
}

function FileBlockEditor({ block, onChange }: { block: FileBlock; onChange: (block: ContentBlock) => void }) {
  const accept = block.fileKind === 'pdf' ? 'application/pdf' : '.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.odt';
  return (
    <div className="cm-stack">
      <div className="cm-form-grid">
        <TextField label="Resource title" value={block.title} placeholder="e.g. Classroom observation checklist" onChange={(title) => onChange({ ...block, title })} />
        <div className="field">
          <span className="field__label">{block.fileKind === 'pdf' ? 'PDF file' : 'Document file'}</span>
          <label className="cm-file-pick">
            <Upload size={16} aria-hidden="true" />
            <span>{block.fileName || 'Choose a file'}</span>
            <input
              type="file"
              accept={accept}
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                registerSessionFile(block.id, file);
                onChange({ ...block, fileName: file.name, sizeLabel: formatBytes(file.size), title: block.title || file.name.replace(/\.[^.]+$/, '') });
              }}
            />
          </label>
        </div>
      </div>
      <Toggle compact label="Learners can download this file" checked={block.downloadable} onChange={(downloadable) => onChange({ ...block, downloadable })} />
      <div className="cm-block__preview">
        <BlockRenderer block={block} />
      </div>
    </div>
  );
}
