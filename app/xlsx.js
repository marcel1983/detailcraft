/* SPDX-License-Identifier: Apache-2.0 */
/**
 * xlsx.js — a workbook with plain lists, written from scratch: Office Open XML (ECMA-376) in a ZIP file (zip.js). No DOM, no library.
 *
 *   writeXlsx(sheets, { date }) → Uint8Array; with { entries: true } the files in it, [{ name, data }], not yet put together (send-files.js)     sheets = [{ name, rows: [[cell, …], …], head: 1 }]
 *     a number is written as a number, anything else as text (never as a formula, whatever it starts with); null or '' leaves the cell empty.
 *     The first `head` rows are bold and stay in view when the sheet is scrolled; columns are as wide as what is in them.
 *     a cell may also be { v, f, fmt, bold }: f a formula without its "=" (v what it comes to now), fmt a number format ('0.00'). Only a program writes one: a text of the user's goes in v.
 *     a sheet may also have widths: [characters], freeze: rows that stay in view (as a rule, `head`), print: { land, paper (its number in the format: 1 Letter, 3 Tabloid, 5 Legal, 8 A3, 9 A4), titles: [first, last]
 *     (rows printed on every page), left, right (texts at the foot; {page} and {pages} are filled in) }. A workbook with none of these is written as it always was.
 *   sheetNames(names) → names a workbook takes: at most 31 characters, none of [ ] : * ? / \, no two alike
 */
import { zip } from './zip.js';

const esc = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** The letters of a column: 0 → A, 26 → AA. */
export const colName = (i) => (i >= 26 ? colName(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + i % 26);

export function sheetNames(names) {
  const taken = new Set();
  return names.map((n) => {
    const base = String(n).replace(/[[\]:*?/\\\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().replace(/^'+|'+$/g, '') || 'Sheet';   // i18n-ignore (a list with no name)
    let s = [...base].slice(0, 31).join('').trim();
    for (let k = 2; taken.has(s.toLowerCase()); k++) { const end = ' ' + k; s = [...base].slice(0, 31 - end.length).join('').trim() + end; }
    taken.add(s.toLowerCase());
    return s;
  });
}

const isCell = (v) => v !== null && typeof v === 'object';
/** The cells' looks past the two every workbook has, as they come up: a number format, bold or not. */
function looks() {
  const list = [];
  const of = (fmt, bold) => {
    if (!fmt) return bold ? 1 : 0;
    const k = fmt + (bold ? '|b' : '|'), i = list.findIndex((q) => q.k === k);
    return (i < 0 ? list.push({ k, fmt, bold }) - 1 : i) + 2;
  };
  return { list, of };
}
function cellXml(at, v, st) {
  const s = st ? ` s="${st}"` : '', num = typeof v.v === 'number' && Number.isFinite(v.v);
  if (v.f) return `<c r="${at}"${s}><f>${esc(v.f)}</f>${num ? `<v>${v.v}</v>` : ''}</c>`;
  if (num) return `<c r="${at}"${s}><v>${v.v}</v></c>`;
  return v.v === null || v.v === undefined || v.v === '' ? '' : `<c r="${at}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(v.v)}</t></is></c>`;
}
const printText = (s) => String(s).slice(0, 110).replace(/&/g, '&&').replace(/\{page\}/g, '&P').replace(/\{pages\}/g, '&N');
function printXml({ land, paper, left = '', right = '' }) {
  const foot = (left ? '&L' + printText(left) : '') + (right ? '&R' + printText(right) : '');
  return `<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="${paper || 9}" orientation="${land ? 'landscape' : 'portrait'}" fitToWidth="1" fitToHeight="0"/>`
    + (foot ? `<headerFooter><oddFooter>${esc(foot)}</oddFooter></headerFooter>` : '');
}
function sheetXml({ rows, head = 1, widths = null, freeze = head, print = null }, S) {
  const cols = Math.max(1, ...rows.map((r) => r.length)), wide = widths || Array.from({ length: cols }, (_, c) => Math.min(60, Math.max(8, ...rows.map((r) => (typeof r[c] === 'string' && r.length === 1 ? 0 : [...String(r[c] ?? '')].length + 2)))));
  const body = rows.map((r, i) => {
    const bold = i < head ? ' s="1"' : '';
    const cells = r.map((v, c) => {
      const at = colName(c) + (i + 1);
      if (v === null || v === undefined || v === '') return '';
      if (isCell(v)) return cellXml(at, v, S.of(v.fmt, v.bold || i < head));
      return typeof v === 'number' && Number.isFinite(v) ? `<c r="${at}"${bold}><v>${v}</v></c>` : `<c r="${at}"${bold} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
    }).join('');
    return `<row r="${i + 1}">${cells}</row>`;
  }).join('');
  const pane = freeze > 0 && rows.length > freeze ? `<pane ySplit="${freeze}" topLeftCell="A${freeze + 1}" activePane="bottomLeft" state="frozen"/>` : '';
  return HEAD + `<worksheet xmlns="${MAIN}">${print ? '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' : ''}<dimension ref="A1:${colName(cols - 1)}${Math.max(1, rows.length)}"/><sheetViews><sheetView workbookViewId="0">${pane}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>`
    + `<cols>${wide.map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${body}</sheetData>${print ? printXml(print) : ''}</worksheet>`;
}
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PKG = 'http://schemas.openxmlformats.org/package/2006/relationships', TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';

export function writeXlsx(sheets, { date = new Date(), entries = false } = {}) {
  const names = sheetNames(sheets.map((s) => s.name)), n = sheets.length, S = looks(), data = sheets.map((s) => sheetXml(s, S)), more = S.list;
  const titled = sheets.flatMap((s, i) => (s.print?.titles ? [`<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${esc(names[i].replace(/'/g, "''"))}'!$${s.print.titles[0]}:$${s.print.titles[1]}</definedName>`] : []));
  const part = (name, type) => `<Override PartName="/xl/${name}" ContentType="${TYPE}${type}+xml"/>`;
  const files = [
    { name: '[Content_Types].xml', data: HEAD + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${part('workbook.xml', 'sheet.main')}${part('styles.xml', 'styles')}${sheets.map((_, i) => part(`worksheets/sheet${i + 1}.xml`, 'worksheet')).join('')}</Types>` },
    { name: '_rels/.rels', data: HEAD + `<Relationships xmlns="${PKG}"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: 'xl/workbook.xml', data: HEAD + `<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets>${names.map((s, i) => `<sheet name="${esc(s)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${titled.length ? `<definedNames>${titled.join('')}</definedNames>` : ''}</workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: HEAD + `<Relationships xmlns="${PKG}">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${n + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>` },
    { name: 'xl/styles.xml', data: HEAD + `<styleSheet xmlns="${MAIN}">${more.length ? `<numFmts count="${more.length}">${more.map((q, i) => `<numFmt numFmtId="${164 + i}" formatCode="${esc(q.fmt)}"/>`).join('')}</numFmts>` : ''}<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${2 + more.length}"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>${more.map((q, i) => `<xf numFmtId="${164 + i}" fontId="${q.bold ? 1 : 0}" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"${q.bold ? ' applyFont="1"' : ''}/>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>` },
    ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: data[i] })),
  ];
  return entries ? files : zip(files, date);
}
