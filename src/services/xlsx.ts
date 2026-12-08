/**
 * Minimal, dependency-free `.xlsx` writer.
 *
 * The report needs a real Excel download, but the project must stay runnable on
 * any machine with just `npm install` (some review machines are offline and
 * share a copied `node_modules`), so this module builds the OOXML package
 * itself instead of pulling in a spreadsheet library.
 *
 * It writes the small subset of SpreadsheetML the report actually uses:
 * several worksheets, one styled/frozen header row, column widths, optional
 * wrapped text columns, shared strings for repeated values, and numeric cells
 * that Excel can sum.
 */

const XML_HEADER = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const MAIN_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PKG_REL_NS = 'http://schemas.openxmlformats.org/package/2006/relationships';
const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** One worksheet: a styled header row followed by data rows. */
export interface XlsxSheet {
  /** Worksheet tab name (Excel limits it to 31 characters). */
  name: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  /** Column widths in character units, one per header. */
  widths: number[];
  /** Column indexes (0-based) whose text should wrap onto several lines. */
  wrapColumns?: number[];
}

/* --- ZIP (store only, UTF-8 names) ------------------------------------- */

let crcTable: Uint32Array | null = null;

function getCrcTable(): Uint32Array {
  if (crcTable) return crcTable;
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index += 1) {
    let value = index;
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    }
    table[index] = value >>> 0;
  }
  crcTable = table;
  return table;
}

function crc32(bytes: Uint8Array): number {
  const table = getCrcTable();
  let crc = 0xffffffff;
  for (let index = 0; index < bytes.length; index += 1) {
    crc = table[(crc ^ bytes[index]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** Append-only little-endian byte writer. */
class ByteWriter {
  private buffer = new Uint8Array(4096);
  private size = 0;

  get length(): number {
    return this.size;
  }

  private ensure(extra: number): void {
    if (this.size + extra <= this.buffer.length) return;
    let capacity = this.buffer.length * 2;
    while (capacity < this.size + extra) capacity *= 2;
    const next = new Uint8Array(capacity);
    next.set(this.buffer.subarray(0, this.size));
    this.buffer = next;
  }

  u16(value: number): void {
    this.ensure(2);
    this.buffer[this.size] = value & 0xff;
    this.buffer[this.size + 1] = (value >>> 8) & 0xff;
    this.size += 2;
  }

  u32(value: number): void {
    this.ensure(4);
    this.buffer[this.size] = value & 0xff;
    this.buffer[this.size + 1] = (value >>> 8) & 0xff;
    this.buffer[this.size + 2] = (value >>> 16) & 0xff;
    this.buffer[this.size + 3] = (value >>> 24) & 0xff;
    this.size += 4;
  }

  bytes(value: Uint8Array): void {
    this.ensure(value.length);
    this.buffer.set(value, this.size);
    this.size += value.length;
  }

  toUint8Array(): Uint8Array {
    return this.buffer.slice(0, this.size);
  }
}

function dosDateTime(date: Date): { time: number; date: number } {
  const time =
    (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2);
  const day =
    ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { time, date: day };
}

interface ZipInput {
  name: string;
  content: string;
}

interface ZipEntryMeta {
  name: Uint8Array;
  crc: number;
  method: number;
  size: number;
  compressedSize: number;
  offset: number;
}

const ZIP_STORED = 0;
const ZIP_DEFLATED = 8;

/**
 * Raw DEFLATE via the platform's CompressionStream. Returns null when the
 * browser cannot do it (the archive then falls back to stored entries).
 */
async function deflateRaw(data: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const stream = new Blob([data.slice().buffer as ArrayBuffer])
      .stream()
      .pipeThrough(new CompressionStream('deflate-raw'));
    const compressed = await new Response(stream).arrayBuffer();
    return new Uint8Array(compressed);
  } catch {
    return null;
  }
}

/** Packages the parts as a ZIP archive (deflated when the browser supports it). */
async function buildZip(files: ZipInput[]): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  const { time, date } = dosDateTime(new Date());
  const output = new ByteWriter();
  const entries: ZipEntryMeta[] = [];

  for (const file of files) {
    const name = encoder.encode(file.name);
    const data = encoder.encode(file.content);
    const crc = crc32(data);
    const deflated = await deflateRaw(data);
    const method = deflated && deflated.length < data.length ? ZIP_DEFLATED : ZIP_STORED;
    const payload = method === ZIP_DEFLATED && deflated ? deflated : data;
    const offset = output.length;

    output.u32(0x04034b50); // local file header
    output.u16(20); // version needed
    output.u16(0x0800); // UTF-8 names
    output.u16(method);
    output.u16(time);
    output.u16(date);
    output.u32(crc);
    output.u32(payload.length);
    output.u32(data.length);
    output.u16(name.length);
    output.u16(0); // extra field length
    output.bytes(name);
    output.bytes(payload);

    entries.push({
      name,
      crc,
      method,
      size: data.length,
      compressedSize: payload.length,
      offset,
    });
  }

  const centralStart = output.length;
  for (const entry of entries) {
    output.u32(0x02014b50); // central directory header
    output.u16(20); // version made by
    output.u16(20); // version needed
    output.u16(0x0800);
    output.u16(entry.method);
    output.u16(time);
    output.u16(date);
    output.u32(entry.crc);
    output.u32(entry.compressedSize);
    output.u32(entry.size);
    output.u16(entry.name.length);
    output.u16(0); // extra
    output.u16(0); // comment
    output.u16(0); // disk number
    output.u16(0); // internal attributes
    output.u32(0); // external attributes
    output.u32(entry.offset);
    output.bytes(entry.name);
  }

  const centralSize = output.length - centralStart;

  output.u32(0x06054b50); // end of central directory
  output.u16(0);
  output.u16(0);
  output.u16(entries.length);
  output.u16(entries.length);
  output.u32(centralSize);
  output.u32(centralStart);
  output.u16(0);

  return output.toUint8Array();
}

/* --- SpreadsheetML ------------------------------------------------------ */

/** Drops characters that XML 1.0 forbids (C0 controls other than tab/LF/CR). */
function stripControlChars(value: string): string {
  let result = '';
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d) continue;
    result += value[index];
  }
  return result;
}

/** Removes characters that are not allowed in XML 1.0, then escapes markup. */
function escapeXml(value: string): string {
  return stripControlChars(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function columnName(index: number): string {
  let name = '';
  let current = index + 1;
  while (current > 0) {
    const remainder = (current - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    current = Math.floor((current - 1) / 26);
  }
  return name;
}

function sanitizeSheetName(name: string, fallback: string): string {
  const cleaned = name.replace(/[[\]:*?/\\]/g, ' ').trim().replace(/^'+|'+$/g, '');
  return cleaned ? cleaned.slice(0, 31) : fallback;
}

/**
 * Sheet XML. Style 0 = body, 1 = header (bold, tinted, hairline bottom),
 * 2 = wrapped body text.
 */
function buildSheetXml(
  sheet: XlsxSheet,
  strings: Map<string, number>,
): { xml: string; stringRefs: number } {
  const rows = [sheet.headers, ...sheet.rows];
  const rowXml: string[] = [];
  let stringRefs = 0;

  for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
    const values = rows[rowIndex];
    const cells: string[] = [];

    for (let column = 0; column < values.length; column += 1) {
      const value = values[column];
      if (value === null || value === undefined || value === '') continue;

      const reference = `${columnName(column)}${rowIndex + 1}`;
      const style = rowIndex === 0 ? 1 : sheet.wrapColumns?.includes(column) ? 2 : 0;

      if (typeof value === 'number' && Number.isFinite(value)) {
        cells.push(`<c r="${reference}" s="${style}"><v>${value}</v></c>`);
      } else {
        const text = String(value);
        let index = strings.get(text);
        if (index === undefined) {
          index = strings.size;
          strings.set(text, index);
        }
        stringRefs += 1;
        cells.push(`<c r="${reference}" s="${style}" t="s"><v>${index}</v></c>`);
      }
    }

    rowXml.push(`<row r="${rowIndex + 1}">${cells.join('')}</row>`);
  }

  const columnCount = Math.max(
    1,
    ...rows.map((values) => values.length),
  );
  const columns = sheet.widths
    .map(
      (width, index) =>
        `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`,
    )
    .join('');

  const xml =
    `${XML_HEADER}<worksheet xmlns="${MAIN_NS}">` +
    `<dimension ref="A1:${columnName(columnCount - 1)}${Math.max(1, rows.length)}"/>` +
    '<sheetViews><sheetView workbookViewId="0">' +
    '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' +
    '<selection pane="bottomLeft" activeCell="A2" sqref="A2"/>' +
    '</sheetView></sheetViews>' +
    '<sheetFormatPr defaultRowHeight="15"/>' +
    `<cols>${columns}</cols>` +
    `<sheetData>${rowXml.join('')}</sheetData>` +
    '</worksheet>';

  return { xml, stringRefs };
}

const STYLES_XML =
  `${XML_HEADER}<styleSheet xmlns="${MAIN_NS}">` +
  '<fonts count="2">' +
  '<font><sz val="11"/><name val="Calibri"/><family val="2"/></font>' +
  '<font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font>' +
  '</fonts>' +
  '<fills count="3">' +
  '<fill><patternFill patternType="none"/></fill>' +
  '<fill><patternFill patternType="gray125"/></fill>' +
  '<fill><patternFill patternType="solid"><fgColor rgb="FFEEF2F7"/><bgColor indexed="64"/></patternFill></fill>' +
  '</fills>' +
  '<borders count="2">' +
  '<border><left/><right/><top/><bottom/><diagonal/></border>' +
  '<border><left/><right/><top/><bottom style="thin"><color rgb="FFD3DAE5"/></bottom><diagonal/></border>' +
  '</borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="3">' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
  '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"/></xf>' +
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf>' +
  '</cellXfs>' +
  '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
  '</styleSheet>';

/** Builds a complete `.xlsx` package for the given sheets. */
export async function buildXlsxWorkbook(sheets: XlsxSheet[]): Promise<Blob> {
  const strings = new Map<string, number>();

  // Worksheets are rendered first: they populate the shared-string table.
  const rendered = sheets.map((sheet) => buildSheetXml(sheet, strings));
  const stringRefs = rendered.reduce((total, entry) => total + entry.stringRefs, 0);

  const sharedStrings =
    `${XML_HEADER}<sst xmlns="${MAIN_NS}" count="${stringRefs}" uniqueCount="${strings.size}">` +
    [...strings.keys()]
      .map((text) => `<si><t xml:space="preserve">${escapeXml(text)}</t></si>`)
      .join('') +
    '</sst>';

  const workbook =
    `${XML_HEADER}<workbook xmlns="${MAIN_NS}" xmlns:r="${REL_NS}"><sheets>` +
    sheets
      .map(
        (sheet, index) =>
          `<sheet name="${escapeXml(sanitizeSheetName(sheet.name, `Sheet${index + 1}`))}" ` +
          `sheetId="${index + 1}" r:id="rId${index + 1}"/>`,
      )
      .join('') +
    '</sheets></workbook>';

  const workbookRels =
    `${XML_HEADER}<Relationships xmlns="${PKG_REL_NS}">` +
    sheets
      .map(
        (_sheet, index) =>
          `<Relationship Id="rId${index + 1}" Type="${REL_NS}/worksheet" ` +
          `Target="worksheets/sheet${index + 1}.xml"/>`,
      )
      .join('') +
    `<Relationship Id="rId${sheets.length + 1}" Type="${REL_NS}/styles" Target="styles.xml"/>` +
    `<Relationship Id="rId${sheets.length + 2}" Type="${REL_NS}/sharedStrings" Target="sharedStrings.xml"/>` +
    '</Relationships>';

  const contentTypes =
    `${XML_HEADER}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    sheets
      .map(
        (_sheet, index) =>
          `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ` +
          'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>',
      )
      .join('') +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>' +
    '</Types>';

  const rootRels =
    `${XML_HEADER}<Relationships xmlns="${PKG_REL_NS}">` +
    `<Relationship Id="rId1" Type="${REL_NS}/officeDocument" Target="xl/workbook.xml"/>` +
    '</Relationships>';

  const files: ZipInput[] = [
    { name: '[Content_Types].xml', content: contentTypes },
    { name: '_rels/.rels', content: rootRels },
    { name: 'xl/workbook.xml', content: workbook },
    { name: 'xl/_rels/workbook.xml.rels', content: workbookRels },
    { name: 'xl/styles.xml', content: STYLES_XML },
    { name: 'xl/sharedStrings.xml', content: sharedStrings },
    ...rendered.map((entry, index) => ({
      name: `xl/worksheets/sheet${index + 1}.xml`,
      content: entry.xml,
    })),
  ];

  const bytes = await buildZip(files);
  return new Blob([bytes.slice().buffer as ArrayBuffer], { type: XLSX_MIME });
}

/** Hands the generated workbook to the browser's download flow. */
export function downloadXlsx(fileName: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  // Let the download start before the object URL is released.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
