/* SPDX-License-Identifier: Apache-2.0 */
/**
 * orep-out.js — own report formats: the table (orep-table.js makeTable) as a workbook and as a CSV file. No DOM. The PDF is orep-pages.js.
 *
 *   tableSheet(T, fmt, { lines, land, paper, foot }) → a sheet for xlsx.js writeXlsx: numbers as numbers, not rounded, with as many decimals shown as the format says; the subtotals and the total as
 *     SUBTOTAL formulas; a length in feet and inches in decimal inches, as in the workbook of every list. lines: the heading's texts
 *   tableCsv(T) → text, the same lines and words as on the page
 */
import { t } from './i18n.js';
import { toCsv } from './csv.js';
import { colName } from './xlsx.js';

const format = (c) => {
  if (c.f === 'no' || c.type === 'n') return '';
  if (c.unit === 'ftin') return '0.0##';
  if (c.dec === null || c.dec === undefined) return '';
  return c.dec ? '0.' + '0'.repeat(c.dec) : '0';
};

export function tableSheet(T, fmt, { lines = [], land = true, paper = 9, foot = {} } = {}) {
  const rows = [[{ v: T.title, bold: true }], ...lines.map((s) => [s]), []], top = rows.length + 1;
  rows.push(T.cols.map((c) => ({ v: c.xhead, bold: true })));
  const wide = T.cols.map((c) => Math.max(8, ...c.xhead.split(' ').map((s) => s.length + 2), Math.min(24, c.xhead.length + 2)));
  /** One cell of a line; `bold` in a subtotal or the total. */
  const cell = (it, c, i, bold) => {
    if (it.raws[i] === null) {
      const s = c.f === 'tick' && it.k === 'row' ? '\u2610' : it.cells[i];
      wide[i] = Math.max(wide[i], Math.min(60, s.length + 2));
      return bold && s ? { v: s, bold } : s;
    }
    wide[i] = Math.max(wide[i], it.cells[i].length + 2);
    const f = format(c);
    return f || bold ? { v: it.raws[i], ...(f ? { fmt: f } : {}), ...(bold ? { bold } : {}) } : it.raws[i];
  };
  const from = []; let first = 0;   // where each open group starts, and the first line of all
  for (const it of T.items) {
    const at = rows.length + 1;
    if (it.k === 'group') { from[it.level] = at + 1; first ||= at + 1; rows.push([{ v: '   '.repeat(it.level) + it.text, bold: true }]); continue; }
    first ||= at;
    const r = T.cols.map((c, i) => cell(it, c, i, it.k !== 'row'));
    if (it.k !== 'row') {
      if (it.at < 0) rows.push([{ v: it.text, bold: true }]);
      const a = it.k === 'total' ? first : from[it.level], end = rows.length;   // SUBTOTAL leaves out the subtotals between them
      T.cols.forEach((c, i) => {
        if (!c.sum || it.raws[i] === null) return;
        const col = colName(i);
        r[i] = { ...(typeof r[i] === 'object' ? r[i] : { v: r[i], bold: true }), f: 'SUBTOTAL(9,' + col + a + ':' + col + end + ')' };
      });
      if (it.at >= 0) {
        r[it.at] = { v: it.text, bold: true };
        let e = it.at + 1; while (e < r.length && !it.cells[e]) e++;   // its words run over the empty cells beside them
        if (e < r.length) wide[it.at] = Math.max(wide[it.at], Math.min(60, it.text.length + 2 - wide.slice(it.at + 1, e).reduce((x, y) => x + y, 0)));
      }
    }
    rows.push(r);
  }
  if (!T.items.length) rows.push([t('orep.none')]);
  const after = [...(fmt.note ? fmt.note.split('\n') : []), ...T.notes];
  if (after.length) rows.push([], ...after.map((s) => [s]));
  if (fmt.sign?.length) rows.push([], ...fmt.sign.map((s) => [s + ': ______________________________']));
  return {
    name: T.title, rows, head: 0, freeze: top, widths: T.cols.map((c, i) => (c.w ? Math.max(4, Math.round(c.w / 1.9)) : wide[i])),
    print: { land, paper, titles: [top, top], left: foot.left || '', right: foot.right || '' },
  };
}

export function tableCsv(T) {
  const rows = [T.cols.map((c) => c.head)];
  for (const it of T.items) {
    if (it.k === 'group') rows.push([it.text]);
    else if (it.k === 'row') rows.push(it.cells);
    else if (it.at < 0) rows.push([it.text], it.cells);
    else rows.push(it.cells.map((s, i) => (i === it.at ? it.text : s)));
  }
  if (T.notes.length) rows.push([], ...T.notes.map((s) => [s]));
  return toCsv(rows);
}
