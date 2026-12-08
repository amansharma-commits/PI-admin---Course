/**
 * Allow-list sanitiser for admin-authored rich text. Content is rendered to
 * learners, so anything outside basic formatting (scripts, event handlers,
 * styles, iframes, javascript: links) is stripped before it is stored or shown.
 */

const ALLOWED_TAGS = new Set([
  'P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'H2', 'H3', 'H4',
  'UL', 'OL', 'LI', 'BLOCKQUOTE', 'A', 'CODE', 'PRE', 'HR', 'SPAN', 'DIV',
]);

const SAFE_URL = /^(https?:|mailto:|#|\/)/i;

function cleanNode(node: Node, doc: Document): Node | null {
  if (node.nodeType === Node.TEXT_NODE) return doc.createTextNode(node.textContent ?? '');
  if (node.nodeType !== Node.ELEMENT_NODE) return null;

  const element = node as Element;
  const children = Array.from(element.childNodes)
    .map((child) => cleanNode(child, doc))
    .filter((child): child is Node => child !== null);

  if (!ALLOWED_TAGS.has(element.tagName)) {
    // Unwrap unknown elements, keep their text - except for executable ones.
    if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED'].includes(element.tagName)) return null;
    const fragment = doc.createDocumentFragment();
    children.forEach((child) => fragment.appendChild(child));
    return fragment;
  }

  // DIV/SPAN from contentEditable are normalised to plain paragraphs/inline text.
  const tag = element.tagName === 'DIV' ? 'p' : element.tagName === 'B' ? 'strong' : element.tagName === 'I' ? 'em' : element.tagName.toLowerCase();
  const clean = doc.createElement(tag);

  if (element.tagName === 'A') {
    const href = element.getAttribute('href') ?? '';
    if (SAFE_URL.test(href.trim())) {
      clean.setAttribute('href', href.trim());
      clean.setAttribute('target', '_blank');
      clean.setAttribute('rel', 'noopener noreferrer');
    }
  }

  children.forEach((child) => clean.appendChild(child));
  return clean;
}

export function sanitizeHtml(html: string): string {
  if (!html) return '';
  const parsed = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const output = document.implementation.createHTMLDocument('');
  const container = output.createElement('div');
  Array.from(parsed.body.childNodes).forEach((child) => {
    const clean = cleanNode(child, output);
    if (clean) container.appendChild(clean);
  });
  return container.innerHTML;
}

/** Plain-text length of rich text (used to detect "empty" editors). */
export function htmlTextLength(html: string): number {
  if (!html) return 0;
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  return (parsed.body.textContent ?? '').trim().length;
}
