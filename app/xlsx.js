/* SPDX-License-Identifier: Apache-2.0 */
/**
 * xlsx.js — a workbook with plain lists, written from scratch: Office Open XML (ECMA-376) in a ZIP file (zip.js). No DOM, no library.
 *
 *   writeXlsx(sheets, { date }) → Uint8Array     sheets = [{ name, rows: [[cell, …], …], head: 1 }]
 *     a number is written as a number, anything else as text (never as a formula, whatever it starts with); null or '' leaves the cell empty.
 *     The first `head` rows are bold and stay in view when the sheet is scrolled; columns are as wide as what is in them.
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

function sheetXml({ rows, head = 1 }) {
  const cols = Math.max(1, ...rows.map((r) => r.length)), wide = Array.from({ length: cols }, (_, c) => Math.min(60, Math.max(8, ...rows.map((r) => (typeof r[c] === 'string' && r.length === 1 ? 0 : [...String(r[c] ?? '')].length + 2)))));
  const body = rows.map((r, i) => {
    const bold = i < head ? ' s="1"' : '';
    const cells = r.map((v, c) => {
      const at = colName(c) + (i + 1);
      if (v === null || v === undefined || v === '') return '';
      return typeof v === 'number' && Number.isFinite(v) ? `<c r="${at}"${bold}><v>${v}</v></c>` : `<c r="${at}"${bold} t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
    }).join('');
    return `<row r="${i + 1}">${cells}</row>`;
  }).join('');
  const pane = head > 0 && rows.length > head ? `<pane ySplit="${head}" topLeftCell="A${head + 1}" activePane="bottomLeft" state="frozen"/>` : '';
  return HEAD + `<worksheet xmlns="${MAIN}"><dimension ref="A1:${colName(cols - 1)}${Math.max(1, rows.length)}"/><sheetViews><sheetView workbookViewId="0">${pane}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>`
    + `<cols>${wide.map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${body}</sheetData></worksheet>`;
}
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PKG = 'http://schemas.openxmlformats.org/package/2006/relationships', TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';

export function writeXlsx(sheets, { date = new Date() } = {}) {
  const names = sheetNames(sheets.map((s) => s.name)), n = sheets.length;
  const part = (name, type) => `<Override PartName="/xl/${name}" ContentType="${TYPE}${type}+xml"/>`;
  return zip([
    { name: '[Content_Types].xml', data: HEAD + `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${part('workbook.xml', 'sheet.main')}${part('styles.xml', 'styles')}${sheets.map((_, i) => part(`worksheets/sheet${i + 1}.xml`, 'worksheet')).join('')}</Types>` },
    { name: '_rels/.rels', data: HEAD + `<Relationships xmlns="${PKG}"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: 'xl/workbook.xml', data: HEAD + `<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets>${names.map((s, i) => `<sheet name="${esc(s)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>` },
    { name: 'xl/_rels/workbook.xml.rels', data: HEAD + `<Relationships xmlns="${PKG}">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${n + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>` },
    { name: 'xl/styles.xml', data: HEAD + `<styleSheet xmlns="${MAIN}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>` },
    ...sheets.map((s, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data: sheetXml(s) })),
  ], date);
}
