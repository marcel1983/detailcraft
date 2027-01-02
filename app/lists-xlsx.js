/* SPDX-License-Identifier: Apache-2.0 */
/**
 * lists-xlsx.js — every list of the reports in one workbook (xlsx.js), one sheet each: the bill of materials' parts, assemblies and
 * bolts, the weight report (by phase, then its parts and its bolts with the phase in the first column), the welds, the bars to buy and
 * how they are cut, the shop splices, the plates to cut, the site bolts by place and how many of each size to send (site-bolts.js), the plates laid out on sheets, and last the notes that go with them. No DOM.
 *
 *   listSheets({ state, built, marks, schedule, nest, dims, plates }) → [{ name, rows }] for writeXlsx; a list with nothing in it has no sheet
 *                plates: the cut list's settings { sheet, kerf, trim }, for the plates laid out on sheets; left out without them
 *   hasWeights({ built, schedule }) → is there anything the weight report counts: steel, bolts, or the bars or welded mesh of footings and concrete
 *   hasLists({ state, built, schedule }) → is there anything to list: those, or sheets of roofs and walls (cover/cover-list.js), which are in no weight of the steel
 *
 * The lists are the ones the tabs and the CSV files show, in the same units and words, so they always agree; what differs is that a number is
 * a number. Feet and inches cannot be one, so those lengths are written in decimal inches and their heading says so.
 */
import { t } from './i18n.js';
import { withUnits, dimStyle, headText } from './dim-style.js';
import { bomTables } from './marks.js';
import { phaseReport, reportTables } from './report.js';
import { cutListTables, plateCutTable, plateSheetTable } from './nest.js';
import { siteRows } from './mark-notes.js';
import { siteBolts, siteTables } from './site-bolts.js';
import { weldRows, cellText, metalNote, columnsOf } from './weld-list.js';
import { masonryTables, wallsOf, NUMERIC as MASONRY_NUMBERS } from './mas/mas-list.js';
import { codeFor, codeText } from './codes/codes.js';
import { coverTables, madeOf, NUMERIC as COVER_NUMBERS } from './cover/cover-list.js';

/** A figure as a list writes it → the number it is: 1234.5, or 1'-3 1/2" and 5/8" in decimal inches; text when it is not a figure. */
export function toNumber(s) {
  if (typeof s !== 'string' || s === '') return s;
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  const m = /^(-?)(?:(\d+)'-)?(?:(\d+)(?:\s+(\d+)\/(\d+))?|(\d+)\/(\d+))"$/.exec(s);
  if (!m) return s;
  const v = Number(m[2] || 0) * 12 + Number(m[3] || 0) + (m[4] ? m[4] / m[5] : 0) + (m[6] ? m[6] / m[7] : 0);
  return m[1] ? -v : v;
}
/** A table of texts (header first) with the figures of its numeric columns as numbers. */
export function numbered(rows, numeric) {
  const n = new Set(numeric), [head, ...body] = rows;
  return [head.map((h, i) => (n.has(i) ? String(h).replace('(ft-in)', '(in)') : h)), ...body.map((r) => r.map((c, i) => (n.has(i) ? toNumber(c) : c)))];
}

const WELD_NUMBERS = new Set(['size', 'length', 'x', 'y', 'z', 'kg', 'line', 'size2', 'len', 'pitch', 'dim', 'thin', 'thick']);

export const hasWeights = ({ built, schedule }) => !!(built.parts.length || built.bolts.length || schedule?.rows.length || built.rc?.mesh?.totals?.weight);
export const hasLists = (X) => hasWeights(X) || (!!X.state && (madeOf(X).length > 0 || wallsOf(X).length > 0));

export function listSheets({ state, built, marks, schedule, nest, dims = null, plates = null }) {
  return withUnits(dims || dimStyle(), () => {
    const B = bomTables(marks, built.bolts, null, built), R = reportTables(phaseReport(state, built, marks, schedule)), C = cutListTables(nest), P = plateCutTable(built, marks), L = plates && P.length ? plateSheetTable(built, marks, plates) : { table: [], tooBig: [] };
    const welds = weldRows(state, built, marks), COLUMNS = columnsOf(welds), phase = t('rep.col.phase'), out = [], add = (name, rows, numeric) => { if (rows.length > 1) out.push({ name: t(name), rows: numbered(rows, numeric) }); };
    const byPhase = (key) => { const list = R.phases.filter((p) => p[key].length > 1); return list.length ? [[phase, ...list[0][key][0]], ...list.flatMap((p) => p[key].slice(1).map((r) => [p.title, ...r]))] : []; }, later = (list) => list.map((i) => i + 1);
    if (marks.parts.length) add('xlsx.parts', B.parts, B.numeric.parts);
    add('xlsx.assemblies', B.assemblies, B.numeric.assemblies);
    add('xlsx.site', siteRows(state, built, marks), [3, 4, 5, 9]);
    add('xlsx.bolts', B.bolts, B.numeric.bolts);
    add('xlsx.phases', R.summary, R.numeric.summary);
    if (marks.parts.length) add('xlsx.phase-parts', byPhase('parts').filter((r, i) => i === 0 || r[1] !== t('rep.total') || r[6] !== '0'), later(R.numeric.parts));
    add('xlsx.phase-bolts', byPhase('bolts'), later(R.numeric.bolts));
    if (R.volume) { add('xlsx.concrete', R.volume.order, R.volume.numeric.order); add('xlsx.concrete-list', R.volume.list, R.volume.numeric.list); }
    add('xlsx.welds', welds.length ? [COLUMNS.map((c) => headText(t('weld.col.' + c))), ...welds.map((r) => COLUMNS.map((c) => cellText(r, c)))] : [], COLUMNS.flatMap((c, i) => (WELD_NUMBERS.has(c) ? [i] : [])));
    if (nest.groups.length) { add('xlsx.stock', C.summary, [2, 4, 5, 6]); add('xlsx.bars', C.bars, [1, 2, 4]); }
    add('xlsx.splices', C.splices, [1, 3]);
    add('xlsx.plates', P, [1, 3, 4, 6, 7, 8, 9]);
    if (!marks.all && built.bolts.some((b) => !b.shop)) {   // the newest lists go after those there were; not of a lot or a load (prod-part.js partOf): what its pieces are bolted to is not in it
      const T = siteTables(siteBolts({ state, built, marks })); add('xlsx.site-bolts', T.rows, T.numeric.rows); add('xlsx.site-bolts-total', T.total, T.numeric.total); out.at(-1).rows.push([], ...T.notes.map((s) => [s]));
    }
    add('xlsx.plate-sheets', L.table, [0, 1, 4, 5]);
    if (madeOf({ state, built }).length) { const [g] = coverTables({ state, built }); add('xlsx.sheeting', g.sheets, COVER_NUMBERS.sheets); add('xlsx.sheeting-screws', g.screws, COVER_NUMBERS.screws); if (g.trims) { add('xlsx.trims', g.trims, COVER_NUMBERS.trims); add('xlsx.trim-widths', g.widths, COVER_NUMBERS.widths); } if (g.gutters) { add('xlsx.gutters', g.gutters, COVER_NUMBERS.gutters); add('xlsx.downs', g.downs, COVER_NUMBERS.downs); add('xlsx.gutter-small', g.small, COVER_NUMBERS.small); } if (g.stops) add('xlsx.stops', g.stops, COVER_NUMBERS.stops); if (g.opens) add('xlsx.deck-opens', g.opens, COVER_NUMBERS.opens); if (g.sheets.length > 1) out.findLast((s) => s.name === t('xlsx.sheeting')).rows.push([], [g.sum], ...g.notes.map((s) => [s])); }
    if (wallsOf({ state }).length) { const [g] = masonryTables({ state, built }), part = (k) => [[t('mas.list.' + k)], ...numbered(g[k], MASONRY_NUMBERS[k])]; add('xlsx.masonry', g.walls, MASONRY_NUMBERS.walls); out.at(-1).rows.push(...['cuts', 'buy', 'concrete'].filter((k) => g[k]?.length > 1).flatMap((k) => [[], ...part(k)]), [], ...g.notes.map((s) => [s])); }
    const code = codeFor(state, 'concrete');
    out.push({ name: t('xlsx.notes'), head: 0, rows: [...R.notes, ...(code.known ? [] : [t('codes.list', { code: codeText(code.id) })]), ...(R.volume?.notes || []), ...metalNote(welds), ...(P.length ? [t('xlsx.note.plates')] : []), ...(L.tooBig.length ? [t('nest.sheet.too-big', { marks: L.tooBig.join(', ') })] : [])].map((n) => [n]) });
    return out;
  });
}
