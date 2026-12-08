import { useEffect, useId, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  Bold,
  Heading2,
  Heading3,
  Italic,
  Link2,
  List,
  ListOrdered,
  Pilcrow,
  Quote,
  Redo2,
  RemoveFormatting,
  Underline,
  Undo2,
} from 'lucide-react';
import { sanitizeHtml } from '../../../services/course/sanitizeHtml';

export interface RichTextEditorProps {
  label: string;
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: number;
  hint?: string;
  labelHidden?: boolean;
}

interface Tool {
  id: string;
  label: string;
  icon: LucideIcon;
  /** document.execCommand name, or 'link' for the inline link field. */
  command: string;
  arg?: string;
}

const TOOLS: (Tool | 'sep')[] = [
  { id: 'p', label: 'Paragraph', icon: Pilcrow, command: 'formatBlock', arg: 'P' },
  { id: 'h2', label: 'Heading', icon: Heading2, command: 'formatBlock', arg: 'H2' },
  { id: 'h3', label: 'Subheading', icon: Heading3, command: 'formatBlock', arg: 'H3' },
  'sep',
  { id: 'bold', label: 'Bold', icon: Bold, command: 'bold' },
  { id: 'italic', label: 'Italic', icon: Italic, command: 'italic' },
  { id: 'underline', label: 'Underline', icon: Underline, command: 'underline' },
  'sep',
  { id: 'ul', label: 'Bulleted list', icon: List, command: 'insertUnorderedList' },
  { id: 'ol', label: 'Numbered list', icon: ListOrdered, command: 'insertOrderedList' },
  { id: 'quote', label: 'Quote', icon: Quote, command: 'formatBlock', arg: 'BLOCKQUOTE' },
  { id: 'link', label: 'Insert link', icon: Link2, command: 'link' },
  'sep',
  { id: 'clear', label: 'Clear formatting', icon: RemoveFormatting, command: 'removeFormat' },
  { id: 'undo', label: 'Undo', icon: Undo2, command: 'undo' },
  { id: 'redo', label: 'Redo', icon: Redo2, command: 'redo' },
];

/**
 * Lightweight WYSIWYG editor (contentEditable + document commands).
 * Output is sanitised on blur, and again whenever it is rendered for learners.
 */
export function RichTextEditor({ label, value, onChange, placeholder = 'Start writing…', minHeight = 160, hint, labelHidden }: RichTextEditorProps) {
  const labelId = useId();
  const editorRef = useRef<HTMLDivElement>(null);
  const lastEmitted = useRef<string>('');
  const savedRange = useRef<Range | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [empty, setEmpty] = useState(true);

  // Sync external value changes (e.g. switching pages) without clobbering typing.
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || value === lastEmitted.current) return;
    editor.innerHTML = sanitizeHtml(value);
    lastEmitted.current = value;
    setEmpty(!(editor.textContent ?? '').trim());
  }, [value]);

  const emit = (sanitize = false) => {
    const editor = editorRef.current;
    if (!editor) return;
    const html = sanitize ? sanitizeHtml(editor.innerHTML) : editor.innerHTML;
    if (sanitize && html !== editor.innerHTML) editor.innerHTML = html;
    setEmpty(!(editor.textContent ?? '').trim() && !editor.querySelector('li'));
    lastEmitted.current = html;
    onChange(html);
  };

  const exec = (command: string, arg?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, arg);
    emit();
  };

  const saveSelection = () => {
    const selection = window.getSelection();
    if (selection && selection.rangeCount > 0 && editorRef.current?.contains(selection.anchorNode)) {
      savedRange.current = selection.getRangeAt(0).cloneRange();
    }
  };

  const applyLink = () => {
    const url = linkUrl.trim();
    setLinkOpen(false);
    const editor = editorRef.current;
    if (!editor || !/^(https?:|mailto:)/i.test(url)) return;
    editor.focus();
    const selection = window.getSelection();
    if (savedRange.current && selection) {
      selection.removeAllRanges();
      selection.addRange(savedRange.current);
    }
    if (selection && selection.isCollapsed) {
      document.execCommand('insertHTML', false, `<a href="${url.replace(/"/g, '&quot;')}">${url.replace(/</g, '&lt;')}</a>`);
    } else {
      document.execCommand('createLink', false, url);
    }
    emit(true);
  };

  const runTool = (tool: Tool) => {
    if (tool.command === 'link') {
      saveSelection();
      setLinkOpen(true);
      return;
    }
    exec(tool.command, tool.arg);
  };

  return (
    <div className="field cm-rte">
      <span className={labelHidden ? 'sr-only' : 'field__label'} id={labelId}>
        {label}
      </span>
      <div className="cm-rte__frame">
        <div className="cm-rte__toolbar" role="toolbar" aria-label={`${label} formatting`}>
          {TOOLS.map((tool, index) =>
            tool === 'sep' ? (
              <span key={`sep-${index}`} className="cm-rte__sep" aria-hidden="true" />
            ) : (
              <button
                key={tool.id}
                type="button"
                className="cm-rte__tool"
                title={tool.label}
                aria-label={tool.label}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => runTool(tool)}
              >
                <tool.icon size={16} aria-hidden="true" />
              </button>
            ),
          )}
        </div>
        {linkOpen ? (
          <div className="cm-rte__link">
            <input
              className="text-input"
              value={linkUrl}
              aria-label="Link address"
              autoFocus
              onChange={(event) => setLinkUrl(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  applyLink();
                }
                if (event.key === 'Escape') setLinkOpen(false);
              }}
            />
            <button type="button" className="btn btn--primary cm-btn-sm" onClick={applyLink}>
              Add link
            </button>
            <button type="button" className="btn btn--secondary cm-btn-sm" onClick={() => setLinkOpen(false)}>
              Cancel
            </button>
          </div>
        ) : null}
        <div className="cm-rte__area-wrap">
          {empty ? <span className="cm-rte__placeholder" aria-hidden="true">{placeholder}</span> : null}
          <div
            ref={editorRef}
            className="cm-rte__area cm-prose"
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-multiline="true"
            aria-labelledby={labelId}
            style={{ minHeight }}
            onInput={() => emit()}
            onBlur={() => emit(true)}
            onKeyUp={saveSelection}
            onMouseUp={saveSelection}
          />
        </div>
      </div>
      {hint ? <p className="field__hint">{hint}</p> : null}
    </div>
  );
}

/** Renders stored rich text for learners (always re-sanitised). */
export function RichTextView({ html, className }: { html: string; className?: string }) {
  return <div className={`cm-prose${className ? ` ${className}` : ''}`} dangerouslySetInnerHTML={{ __html: sanitizeHtml(html) }} />;
}
